import { getLoggerService } from '@orm/context.js';
import { ScheduledJobService } from '@orm/services/account/scheduledJob.js';

export const DIRECTORY_FILTER_SYNC_JOB_TYPE = 'directory-filter-sync';

export type DirectoryFilterNoteKind = 'feed' | 'item' | 'clip' | 'playlist' | 'account' | 'person';

export type DirectoryFilterNote = {
  kind: DirectoryFilterNoteKind;
  /** Numeric feed id or person id, or id_text for item, clip, playlist, and account. */
  id: string;
  op: 'sync' | 'delete';
  /** When true, delete batches from this note wait for the engine task. Upserts never wait. */
  wait: boolean;
};

export type DirectoryFilterApplyStatus = 'ok' | 'retry' | 'drop';

type DirectoryFilterIndexBridge = {
  enabled: () => boolean;
  apply: (notes: readonly DirectoryFilterNote[]) => Promise<DirectoryFilterApplyStatus>;
};

const pending = new Map<string, DirectoryFilterNote>();

let directoryFilterIndexBridge: DirectoryFilterIndexBridge | null = null;

function noteKey(note: DirectoryFilterNote): string {
  return `${note.kind}:${note.id}`;
}

export function setDirectoryFilterIndexBridge(bridge: DirectoryFilterIndexBridge | null): void {
  directoryFilterIndexBridge = bridge;
}

export function noteDirectoryFilter(note: DirectoryFilterNote): void {
  pending.set(noteKey(note), note);
}

function restoreAbsent(notes: readonly DirectoryFilterNote[]): void {
  for (const note of notes) {
    const key = noteKey(note);
    if (!pending.has(key)) {
      pending.set(key, note);
    }
  }
}

type NoteLogFields = {
  kind?: string;
  id?: string;
  status: DirectoryFilterApplyStatus;
  count?: number;
};

function writeLog(status: DirectoryFilterApplyStatus, fields: NoteLogFields): void {
  const message = 'directory filter index note';
  try {
    const logger = getLoggerService();
    if (status === 'ok') {
      logger.info(message, fields);
      return;
    }
    if (status === 'retry') {
      logger.warn(message, fields);
      return;
    }
    logger.error(message, fields);
  } catch {
    const count = fields.count === undefined ? '' : ` count=${fields.count}`;
    const kind = fields.kind === undefined ? '' : ` kind=${fields.kind}`;
    const id = fields.id === undefined ? '' : ` id=${fields.id}`;
    const line = `${message}${kind}${id}${count} status=${fields.status}`;
    if (status === 'drop') {
      console.error(line);
      return;
    }
    console.warn(line);
  }
}

function logNotes(notes: readonly DirectoryFilterNote[], status: DirectoryFilterApplyStatus): void {
  const note = notes[0];
  if (notes.length === 1 && note !== undefined) {
    writeLog(status, { kind: note.kind, id: note.id, status });
    return;
  }
  writeLog(status, { status, count: notes.length });
}

async function enqueueNotes(notes: readonly DirectoryFilterNote[]): Promise<void> {
  const runAfter = new Date();
  const service = new ScheduledJobService();
  for (const note of notes) {
    await service.upsertByDedupeKey({
      dedupe_key: `directory-filter:${note.kind}:${note.id}`,
      job_type: DIRECTORY_FILTER_SYNC_JOB_TYPE,
      payload: {
        kind: note.kind,
        id: note.id,
        op: note.op,
        wait: note.wait,
      },
      run_after: runAfter,
    });
  }
}

async function deliver(notes: readonly DirectoryFilterNote[]): Promise<void> {
  const bridge = directoryFilterIndexBridge;
  if (bridge === null) {
    await enqueueNotes(notes);
    logNotes(notes, 'retry');
    return;
  }

  try {
    if (!bridge.enabled()) {
      return;
    }
  } catch (error) {
    logNotes(notes, 'retry');
    console.error('directory filter index note bridge enabled failed', error);
    await enqueueNotes(notes);
    return;
  }

  let status: DirectoryFilterApplyStatus;
  try {
    status = await bridge.apply(notes);
  } catch (error) {
    logNotes(notes, 'retry');
    console.error('directory filter index note apply failed', error);
    await enqueueNotes(notes);
    return;
  }

  if (status === 'retry') {
    await enqueueNotes(notes);
  }
  logNotes(notes, status);
}

export async function flushDirectoryFilterPending(): Promise<void> {
  if (pending.size === 0) {
    return;
  }
  const notes = [...pending.values()];
  pending.clear();
  try {
    await deliver(notes);
  } catch (error) {
    restoreAbsent(notes);
    console.error('directory filter index note flush failed', error);
  }
}

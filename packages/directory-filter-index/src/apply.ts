import type {
  DirectoryFilterDocument,
  DirectoryFilterEngine,
  DirectoryFilterWriteResult,
} from '@podverse/directory-filter-engine';
import { getDirectoryFilterEngine } from '@podverse/directory-filter-engine';
import type { DirectoryFilterApplyStatus, DirectoryFilterNote } from '@podverse/orm';

import { loadDirectoryFilterSync } from './load.js';
import { directoryFilterIndexSettings } from './settings.js';
import type { DirectoryFilterIndexUid, DirectoryFilterSyncChange } from './types.js';
import {
  DIRECTORY_FILTER_BATCH_SIZE,
  DIRECTORY_FILTER_INDEX_UIDS,
  DIRECTORY_FILTER_TASK_WAIT_MS,
} from './types.js';

const preparedIndexUids = new Set<DirectoryFilterIndexUid>();

type Slot = {
  document: DirectoryFilterDocument | null;
  wait: boolean;
};

type GroupedIndex = {
  upserts: DirectoryFilterDocument[];
  deletesWait: string[];
  deletesNow: string[];
};

function statusFromWrite(
  result: DirectoryFilterWriteResult,
  waiting: boolean
): DirectoryFilterApplyStatus {
  if (result.status === 'ready') {
    return 'ok';
  }
  if (result.status === 'accepted') {
    return waiting ? 'retry' : 'ok';
  }
  if (result.status === 'unavailable' || result.status === 'timeout') {
    return 'retry';
  }
  return 'drop';
}

function combineStatus(
  left: DirectoryFilterApplyStatus,
  right: DirectoryFilterApplyStatus
): DirectoryFilterApplyStatus {
  if (left === 'retry' || right === 'retry') {
    return 'retry';
  }
  if (left === 'drop' || right === 'drop') {
    return 'drop';
  }
  return 'ok';
}

function logIndex(
  indexUid: string,
  status: DirectoryFilterApplyStatus,
  ids: readonly string[]
): void {
  if (status === 'ok') {
    return;
  }
  console.error('directory filter index', { indexUid, status, ids });
}

async function finishWrite(
  engine: DirectoryFilterEngine,
  indexUid: string,
  result: DirectoryFilterWriteResult,
  wait: boolean,
  ids: readonly string[]
): Promise<DirectoryFilterApplyStatus> {
  if (result.status === 'accepted' && wait) {
    const waited = await engine.waitForTask(result.taskUid, DIRECTORY_FILTER_TASK_WAIT_MS);
    const status = statusFromWrite(waited, true);
    logIndex(indexUid, status, ids);
    return status;
  }
  const status = statusFromWrite(result, false);
  logIndex(indexUid, status, ids);
  return status;
}

export function resetDirectoryFilterIndexForTests(): void {
  preparedIndexUids.clear();
}

export async function ensureDirectoryFilterIndexSettings(
  engine: DirectoryFilterEngine,
  indexUid: DirectoryFilterIndexUid,
  useCache: boolean
): Promise<DirectoryFilterApplyStatus> {
  if (useCache && preparedIndexUids.has(indexUid)) {
    return 'ok';
  }
  const ensured = await finishWrite(engine, indexUid, await engine.ensureIndex(indexUid), true, []);
  if (ensured !== 'ok') {
    return ensured;
  }
  const updated = await finishWrite(
    engine,
    indexUid,
    await engine.updateSettings(indexUid, directoryFilterIndexSettings(indexUid)),
    true,
    []
  );
  if (updated !== 'ok') {
    return updated;
  }
  if (useCache) {
    preparedIndexUids.add(indexUid);
  }
  return 'ok';
}

function chunks<T>(items: readonly T[]): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += DIRECTORY_FILTER_BATCH_SIZE) {
    batches.push(items.slice(index, index + DIRECTORY_FILTER_BATCH_SIZE));
  }
  return batches;
}

function groupChanges(
  changes: readonly DirectoryFilterSyncChange[]
): Map<DirectoryFilterIndexUid, GroupedIndex> {
  const slots = new Map<DirectoryFilterIndexUid, Map<string, Slot>>();
  for (const change of changes) {
    let ids = slots.get(change.indexUid);
    if (ids === undefined) {
      ids = new Map();
      slots.set(change.indexUid, ids);
    }
    for (const document of change.upserts) {
      if (document.id === '') {
        continue;
      }
      ids.set(document.id, { document, wait: false });
    }
    for (const id of change.deletes) {
      if (id === '') {
        continue;
      }
      ids.set(id, { document: null, wait: change.wait });
    }
  }

  const grouped = new Map<DirectoryFilterIndexUid, GroupedIndex>();
  for (const indexUid of DIRECTORY_FILTER_INDEX_UIDS) {
    const ids = slots.get(indexUid);
    if (ids === undefined) {
      continue;
    }
    const upserts: DirectoryFilterDocument[] = [];
    const deletesWait: string[] = [];
    const deletesNow: string[] = [];
    for (const [id, slot] of ids) {
      if (slot.document === null) {
        if (slot.wait) {
          deletesWait.push(id);
        } else {
          deletesNow.push(id);
        }
      } else {
        upserts.push(slot.document);
      }
    }
    grouped.set(indexUid, { upserts, deletesWait, deletesNow });
  }
  return grouped;
}

async function sendUpserts(
  engine: DirectoryFilterEngine,
  indexUid: DirectoryFilterIndexUid,
  documents: readonly DirectoryFilterDocument[]
): Promise<DirectoryFilterApplyStatus> {
  let status: DirectoryFilterApplyStatus = 'ok';
  for (const batch of chunks(documents)) {
    const result = await engine.upsertDocuments(indexUid, batch);
    status = combineStatus(
      status,
      await finishWrite(
        engine,
        indexUid,
        result,
        false,
        batch.map((document) => document.id)
      )
    );
  }
  return status;
}

async function sendDeletes(
  engine: DirectoryFilterEngine,
  indexUid: DirectoryFilterIndexUid,
  ids: readonly string[],
  wait: boolean
): Promise<DirectoryFilterApplyStatus> {
  let status: DirectoryFilterApplyStatus = 'ok';
  for (const batch of chunks(ids)) {
    const result = await engine.deleteDocuments(indexUid, batch);
    status = combineStatus(status, await finishWrite(engine, indexUid, result, wait, batch));
  }
  return status;
}

export async function applyDirectoryFilterNotesWithEngine(
  engine: DirectoryFilterEngine,
  notes: readonly DirectoryFilterNote[]
): Promise<DirectoryFilterApplyStatus> {
  if (notes.length === 0) {
    return 'ok';
  }
  const grouped = groupChanges(await loadDirectoryFilterSync(notes));
  let status: DirectoryFilterApplyStatus = 'ok';
  for (const [indexUid, group] of grouped) {
    const settings = await ensureDirectoryFilterIndexSettings(engine, indexUid, true);
    status = combineStatus(status, settings);
    if (settings !== 'ok') {
      continue;
    }
    status = combineStatus(status, await sendUpserts(engine, indexUid, group.upserts));
    status = combineStatus(status, await sendDeletes(engine, indexUid, group.deletesNow, false));
    status = combineStatus(status, await sendDeletes(engine, indexUid, group.deletesWait, true));
  }
  return status;
}

export async function applyDirectoryFilterNotes(
  notes: readonly DirectoryFilterNote[]
): Promise<DirectoryFilterApplyStatus> {
  return applyDirectoryFilterNotesWithEngine(getDirectoryFilterEngine(), notes);
}

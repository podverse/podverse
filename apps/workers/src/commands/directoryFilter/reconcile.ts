import type { CommandLineArgs } from '@workers/commands/index.js';
import { getLogger } from '@workers/factories/logger.js';

import type {
  DirectoryFilterDocument,
  DirectoryFilterWriteResult,
} from '@podverse/directory-filter-engine';
import { getDirectoryFilterEngine } from '@podverse/directory-filter-engine';
import type { DirectoryFilterIndexUid } from '@podverse/directory-filter-index';
import {
  DIRECTORY_FILTER_BATCH_SIZE,
  DIRECTORY_FILTER_INDEX_UIDS,
  ensureDirectoryFilterIndexSettings,
  readDirectoryFilterReconcilePage,
} from '@podverse/directory-filter-index';

function isDryRun(args: CommandLineArgs): boolean {
  return args['dry-run'] !== undefined || args.dryRun !== undefined || args.dry_run !== undefined;
}

function rowLimit(args: CommandLineArgs): number | null {
  if (!('limit' in args)) {
    return null;
  }
  const raw = args.limit;
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    throw new Error('directory filter reconcile limit must be a positive integer');
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error('directory filter reconcile limit must be a positive integer');
  }
  return parsed;
}

function wasQueued(result: DirectoryFilterWriteResult): boolean {
  return result.status === 'ready' || result.status === 'accepted';
}

async function sendUpserts(
  indexUid: DirectoryFilterIndexUid,
  documents: readonly DirectoryFilterDocument[]
): Promise<boolean> {
  const engine = getDirectoryFilterEngine();
  const logger = getLogger();
  let queued = true;
  for (let index = 0; index < documents.length; index += DIRECTORY_FILTER_BATCH_SIZE) {
    const batch = documents.slice(index, index + DIRECTORY_FILTER_BATCH_SIZE);
    const result = await engine.upsertDocuments(indexUid, batch);
    if (!wasQueued(result)) {
      queued = false;
      logger.error(
        `directoryFilterReconcile ${indexUid} upsert ${result.status} count=${batch.length}`
      );
    }
  }
  return queued;
}

async function sendDeletes(
  indexUid: DirectoryFilterIndexUid,
  ids: readonly string[]
): Promise<boolean> {
  const engine = getDirectoryFilterEngine();
  const logger = getLogger();
  let queued = true;
  for (let index = 0; index < ids.length; index += DIRECTORY_FILTER_BATCH_SIZE) {
    const batch = ids.slice(index, index + DIRECTORY_FILTER_BATCH_SIZE);
    const result = await engine.deleteDocuments(indexUid, batch);
    if (!wasQueued(result)) {
      queued = false;
      logger.error(
        `directoryFilterReconcile ${indexUid} delete ${result.status} count=${batch.length}`
      );
    }
  }
  return queued;
}

export async function directoryFilterReconcile(args: CommandLineArgs): Promise<void> {
  const logger = getLogger();
  const limit = rowLimit(args);
  const engine = getDirectoryFilterEngine();
  if (!engine.enabled) {
    logger.info('directory filter engine off');
    return;
  }

  const dryRun = isDryRun(args);
  let failed = false;

  for (const indexUid of DIRECTORY_FILTER_INDEX_UIDS) {
    if (!dryRun) {
      const settings = await ensureDirectoryFilterIndexSettings(engine, indexUid, false);
      if (settings !== 'ok') {
        failed = true;
        logger.error(`directoryFilterReconcile index=${indexUid} settings=${settings}`);
      }
    }

    let afterId = 0;
    let seen = 0;
    let upsertCount = 0;
    let deleteCount = 0;
    while (limit === null || seen < limit) {
      const remaining = limit === null ? DIRECTORY_FILTER_BATCH_SIZE : limit - seen;
      const take = Math.min(DIRECTORY_FILTER_BATCH_SIZE, remaining);
      if (take <= 0) {
        break;
      }
      const page = await readDirectoryFilterReconcilePage(indexUid, afterId, take);
      seen += page.rowCount;
      upsertCount += page.upserts.length;
      deleteCount += page.deletes.length;
      if (!dryRun && page.upserts.length > 0) {
        const queued = await sendUpserts(indexUid, page.upserts);
        if (!queued) {
          failed = true;
        }
      }
      if (!dryRun && page.deletes.length > 0) {
        const queued = await sendDeletes(indexUid, page.deletes);
        if (!queued) {
          failed = true;
        }
      }
      if (page.rowCount === 0 || page.lastId === null || page.rowCount < take) {
        break;
      }
      afterId = page.lastId;
    }

    logger.info(
      `directoryFilterReconcile ${indexUid} upserts=${upsertCount} ` +
        `deletes=${deleteCount} dry_run=${dryRun}`
    );
  }

  if (failed) {
    throw new Error('directory filter reconcile finished with a batch that was not queued');
  }
}

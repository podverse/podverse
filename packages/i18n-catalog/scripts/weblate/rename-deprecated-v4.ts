import { hasFlag, isCliEntry } from '../cli.js';
import {
  isRecord,
  joinUrl,
  listPaginatedResults,
  weblateJson,
  type WeblateRequestOptions,
} from './api.js';
import {
  redactSecret,
  resolveWeblateConfig,
  type WeblateConfig,
  type WeblateEnvOptions,
} from './env.js';

const CATEGORY_SLUG = 'v4-archive';
const CATEGORY_NAME = 'Deprecated: v4 archive (locked)';
const ANNOUNCEMENT =
  'Podverse NextGen translations now live on this same project in Shared, Consumer (Web + Mobile), Management Web, and Mobile Only. The deprecated v4 components are in the Deprecated: v4 archive (locked) category and stay readable. Confirmed v4 strings were imported where the NextGen meaning still matches; the rest remain in the locked archive. Review the mapping: https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md';
const PROJECT_INSTRUCTIONS = [
  'Translate Shared, Consumer (Web + Mobile), Management Web, and Mobile Only.',
  'The Deprecated: v4 archive (locked) category keeps the old Podverse translations readable.',
  'Confirmed v4 human translations were imported where the NextGen meaning still matches. Unmatched v4 strings remain in the locked archive. See https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md.',
  'Yellow Needs editing strings are AI drafts. Confirming or editing a yellow string marks it human-verified and writes it to overrides/.',
  'Keep {placeholders} and XML tags intact.',
  'Legal agreements are not in Weblate.',
].join(' ');
const LEGACY_COMPONENTS = [
  { slug: 'podverse-rn', name: 'Deprecated: v4 Mobile App (locked)' },
  { slug: 'podverse-web', name: 'Deprecated: v4 Website (locked)' },
  { slug: 'glossary', name: 'Deprecated: v4 Glossary (locked)' },
] as const;
const STALE_ANNOUNCEMENT_MARKERS = [
  'v4 archive (locked)',
  'This legacy project is now locked',
  'new Podverse NextGen Weblate project',
] as const;

export type RenameLog = (message: string) => void;

export type RenameOptions = WeblateEnvOptions & {
  dryRun?: boolean;
  fetchImpl?: typeof fetch;
  log?: RenameLog;
};

function defaultLog(message: string): void {
  console.info(message);
}

function createSafeLog(log: RenameLog, token: string): RenameLog {
  return (message: string) => {
    log(redactSecret(message, token));
  };
}

function apiOptions(
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: RenameLog
): WeblateRequestOptions {
  return {
    fetchImpl,
    token: config.token,
    onRetry: (status) => {
      if (status === 423) {
        log('Weblate repository is locked; retrying');
        return;
      }
      log('Weblate throttled a request; retrying');
    },
  };
}

function requiredString(payload: unknown, field: string, label: string): string {
  if (!isRecord(payload) || typeof payload[field] !== 'string' || payload[field] === '') {
    throw new Error(`Weblate ${label} is missing ${field}`);
  }
  return payload[field];
}

function isStaleAnnouncement(message: string): boolean {
  if (message === ANNOUNCEMENT) {
    return false;
  }
  return STALE_ANNOUNCEMENT_MARKERS.some((marker) => message.includes(marker));
}

async function replaceAnnouncement(
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: RenameLog
): Promise<void> {
  const announcementsUrl = joinUrl(
    config.url,
    `/api/projects/${encodeURIComponent(config.project)}/announcements/`
  );
  const listed = await listPaginatedResults(announcementsUrl, apiOptions(config, fetchImpl, log));
  let hasCurrent = false;
  for (const item of listed) {
    if (!isRecord(item) || typeof item.message !== 'string' || typeof item.id !== 'number') {
      continue;
    }
    if (item.message === ANNOUNCEMENT) {
      hasCurrent = true;
      continue;
    }
    if (!isStaleAnnouncement(item.message)) {
      continue;
    }
    log(`Deleting stale announcement ${item.id}`);
    await weblateJson(joinUrl(announcementsUrl, `/${item.id}/`), {
      ...apiOptions(config, fetchImpl, log),
      method: 'DELETE',
    });
  }
  if (hasCurrent) {
    log('Deprecated announcement already posted');
    return;
  }
  log('Posting deprecated announcement');
  await weblateJson(announcementsUrl, {
    ...apiOptions(config, fetchImpl, log),
    method: 'POST',
    json: {
      message: ANNOUNCEMENT,
      severity: 'warning',
      notify: false,
    },
  });
}

async function renameCategory(
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: RenameLog
): Promise<void> {
  const listed = await listPaginatedResults(
    joinUrl(config.url, `/api/projects/${encodeURIComponent(config.project)}/categories/`),
    apiOptions(config, fetchImpl, log)
  );
  const existing = listed.find((item) => isRecord(item) && item.slug === CATEGORY_SLUG);
  if (!isRecord(existing)) {
    throw new Error(`Weblate category ${CATEGORY_SLUG} was not found`);
  }
  if (existing.name === CATEGORY_NAME) {
    log(`Category ${CATEGORY_SLUG} already named ${CATEGORY_NAME}`);
    return;
  }
  log(`Renaming category ${CATEGORY_SLUG}`);
  await weblateJson(requiredString(existing, 'url', `category ${CATEGORY_SLUG}`), {
    ...apiOptions(config, fetchImpl, log),
    method: 'PATCH',
    json: { name: CATEGORY_NAME },
  });
}

async function renameLegacyComponent(
  slug: string,
  name: string,
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: RenameLog
): Promise<void> {
  const listed = await listPaginatedResults(
    joinUrl(config.url, `/api/projects/${encodeURIComponent(config.project)}/components/`),
    apiOptions(config, fetchImpl, log)
  );
  const existing = listed.find((item) => isRecord(item) && item.slug === slug);
  if (!isRecord(existing)) {
    throw new Error(`Weblate component ${slug} was not found`);
  }
  const componentUrl = requiredString(existing, 'url', `component ${slug}`);
  const lockUrl = requiredString(existing, 'lock_url', `component ${slug}`);

  if (existing.name === name) {
    log(`Component ${slug} already named ${name}`);
  } else {
    if (existing.locked === true) {
      log(`Unlocking ${slug} to rename it`);
      await weblateJson(lockUrl, {
        ...apiOptions(config, fetchImpl, log),
        method: 'POST',
        json: { lock: false },
      });
    }
    log(`Renaming ${slug}`);
    await weblateJson(componentUrl, {
      ...apiOptions(config, fetchImpl, log),
      method: 'PATCH',
      json: { name },
    });
  }

  log(`Locking ${slug}`);
  await weblateJson(lockUrl, {
    ...apiOptions(config, fetchImpl, log),
    method: 'POST',
    json: { lock: true },
  });
}

export async function renameDeprecatedV4(options: RenameOptions = {}): Promise<void> {
  if (options.dryRun === true) {
    return;
  }

  const config = await resolveWeblateConfig(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = createSafeLog(options.log ?? defaultLog, config.token);
  log(`Renaming deprecated v4 Weblate labels on project ${config.project}`);

  const projectUrl = joinUrl(config.url, `/api/projects/${encodeURIComponent(config.project)}/`);
  log(`Updating project ${config.project} instructions`);
  await weblateJson(projectUrl, {
    ...apiOptions(config, fetchImpl, log),
    method: 'PATCH',
    json: { instructions: PROJECT_INSTRUCTIONS },
  });

  await replaceAnnouncement(config, fetchImpl, log);
  await renameCategory(config, fetchImpl, log);
  for (const component of LEGACY_COMPONENTS) {
    await renameLegacyComponent(component.slug, component.name, config, fetchImpl, log);
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = hasFlag(args, '--dry-run');

  try {
    if (dryRun) {
      console.info('Dry run: would rename deprecated v4 Weblate labels on project podverse');
      console.info(`- Rename category ${CATEGORY_SLUG} to ${CATEGORY_NAME}`);
      for (const component of LEGACY_COMPONENTS) {
        console.info(`- Rename ${component.slug} to ${component.name}`);
      }
      console.info('- Replace the project announcement and translation instructions');
      return;
    }
    await renameDeprecatedV4();
    console.info('Renamed deprecated v4 Weblate labels on project podverse');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Weblate deprecated rename failed';
    console.error(message);
    process.exit(1);
  }
}

if (isCliEntry(import.meta.url)) {
  void main();
}

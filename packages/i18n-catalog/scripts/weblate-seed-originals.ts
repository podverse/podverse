import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { hasFlag, isCliEntry, readFlagValue } from './cli.js';
import {
  isLayerName,
  isRequiredLocale,
  type LayerName,
  LAYERS,
  REQUIRED_LOCALES,
  SOURCE_LOCALE,
} from './locales.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PACKAGE_ROOT = path.resolve(__dirname, '..');

const POLL_INTERVAL_MS = 1000;
const POLL_TIMEOUT_MS = 120_000;

export type SeedTarget = {
  layer: LayerName;
  locale: string;
  filePath: string;
};

export type SeedOptions = {
  packageRoot?: string;
  dryRun?: boolean;
  layer?: string;
  locale?: string;
  fetchImpl?: typeof fetch;
  env?: NodeJS.ProcessEnv;
};

function originalsPath(packageRoot: string, layer: LayerName, locale: string): string {
  return path.join(packageRoot, layer, 'originals', `${locale}.json`);
}

export function listSeedTargets(options: SeedOptions = {}): SeedTarget[] {
  const packageRoot = options.packageRoot ?? DEFAULT_PACKAGE_ROOT;
  const layers = options.layer === undefined ? [...LAYERS] : [options.layer];
  const locales =
    options.locale === undefined
      ? REQUIRED_LOCALES.filter((locale) => locale !== SOURCE_LOCALE)
      : [options.locale];

  const targets: SeedTarget[] = [];
  for (const layer of layers) {
    if (!isLayerName(layer)) {
      throw new Error(`Unknown layer ${layer}`);
    }
    for (const locale of locales) {
      if (locale === SOURCE_LOCALE) {
        continue;
      }
      if (!isRequiredLocale(locale)) {
        throw new Error(`Unknown locale ${locale}`);
      }
      const filePath = originalsPath(packageRoot, layer, locale);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Missing originals file ${filePath}`);
      }
      targets.push({ layer, locale, filePath });
    }
  }
  return targets;
}

function requireEnv(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (value === undefined || value.trim() === '') {
    throw new Error(`${name} is unset`);
  }
  return value.trim();
}

function joinUrl(base: string, suffix: string): string {
  return `${base.replace(/\/$/, '')}${suffix}`;
}

async function pollTask(taskUrl: string, token: string, fetchImpl: typeof fetch): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < POLL_TIMEOUT_MS) {
    const response = await fetchImpl(taskUrl, {
      headers: {
        Authorization: `Token ${token}`,
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      throw new Error(`Weblate task poll failed (${response.status}) for ${taskUrl}`);
    }
    const payload: unknown = await response.json();
    if (typeof payload !== 'object' || payload === null) {
      throw new Error(`Weblate task poll returned a non-object for ${taskUrl}`);
    }
    const completed = 'completed' in payload ? payload.completed : undefined;
    if (completed === true) {
      const result = 'result' in payload ? payload.result : undefined;
      if (
        typeof result === 'object' &&
        result !== null &&
        'result' in result &&
        result.result === false
      ) {
        const detail =
          'detail' in result && typeof result.detail === 'string' ? result.detail : 'upload failed';
        throw new Error(`Weblate upload task failed: ${detail}`);
      }
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, POLL_INTERVAL_MS);
    });
  }
  throw new Error(`Weblate task timed out: ${taskUrl}`);
}

async function uploadTarget(
  target: SeedTarget,
  config: { url: string; project: string; token: string },
  fetchImpl: typeof fetch
): Promise<void> {
  const endpoint = joinUrl(
    config.url,
    `/api/translations/${encodeURIComponent(config.project)}/${encodeURIComponent(target.layer)}/${encodeURIComponent(target.locale)}/file/`
  );
  const body = new FormData();
  body.set('method', 'fuzzy');
  body.set('conflicts', 'ignore');
  body.set('background', 'true');
  body.set('file', new Blob([fs.readFileSync(target.filePath)]), `${target.locale}.json`);

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Token ${config.token}`,
      Accept: 'application/json',
    },
    body,
  });

  if (response.status !== 202 && !response.ok) {
    const text = await response.text();
    throw new Error(
      `Weblate upload failed for ${target.layer}/${target.locale} (${response.status}): ${text}`
    );
  }

  const payload: unknown = await response.json();
  if (typeof payload !== 'object' || payload === null || !('task_url' in payload)) {
    throw new Error(`Weblate upload for ${target.layer}/${target.locale} did not return task_url`);
  }
  const taskUrl = payload.task_url;
  if (typeof taskUrl !== 'string' || taskUrl === '') {
    throw new Error(
      `Weblate upload for ${target.layer}/${target.locale} returned an empty task_url`
    );
  }
  await pollTask(taskUrl, config.token, fetchImpl);
}

export async function seedOriginals(options: SeedOptions = {}): Promise<SeedTarget[]> {
  const env = options.env ?? process.env;
  const targets = listSeedTargets(options);

  if (options.dryRun === true) {
    return targets;
  }

  const config = {
    url: requireEnv(env, 'WEBLATE_URL'),
    project: requireEnv(env, 'WEBLATE_PROJECT'),
    token: requireEnv(env, 'WEBLATE_API_TOKEN'),
  };
  const fetchImpl = options.fetchImpl ?? fetch;

  for (const target of targets) {
    await uploadTarget(target, config, fetchImpl);
  }
  return targets;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = hasFlag(args, '--dry-run');
  const layer = readFlagValue(args, '--layer');
  const locale = readFlagValue(args, '--locale');

  try {
    const targets = await seedOriginals({ dryRun, layer, locale });
    if (dryRun) {
      console.info(`Dry run: ${targets.length} originals files would be uploaded`);
      for (const target of targets) {
        console.info(`- ${target.layer}/${target.locale}: ${target.filePath}`);
      }
      return;
    }
    console.info(`Seeded ${targets.length} originals files to Weblate`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Weblate seed failed';
    console.error(message);
    process.exit(1);
  }
}

if (isCliEntry(import.meta.url)) {
  void main();
}

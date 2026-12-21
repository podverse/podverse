import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getLeafEntries, parseJsonObject } from '../catalog-json.js';
import { hasFlag, isCliEntry, readFlagValue } from '../cli.js';
import {
  isLayerName,
  isRequiredLocale,
  type LayerName,
  LAYERS,
  REQUIRED_LOCALES,
  SOURCE_LOCALE,
} from '../locales.js';
import { isRecord, joinUrl, pollTask } from './api.js';
import {
  redactSecret,
  resolveWeblateConfig,
  type WeblateConfig,
  type WeblateEnvOptions,
} from './env.js';
import { weblateLanguageCode } from './seed-originals.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PACKAGE_ROOT = path.resolve(__dirname, '../..');

export type RefreshTarget = {
  layer: LayerName;
  locale: string;
  filePath: string;
  overrideCount: number;
};

export type RefreshOptions = WeblateEnvOptions & {
  packageRoot?: string;
  dryRun?: boolean;
  layer?: string;
  locale?: string;
  fetchImpl?: typeof fetch;
};

function overridesPath(packageRoot: string, layer: LayerName, locale: string): string {
  return path.join(packageRoot, layer, 'overrides', `${locale}.json`);
}

function countOverrideLeaves(filePath: string): number {
  if (!fs.existsSync(filePath)) {
    return 0;
  }
  return getLeafEntries(parseJsonObject(filePath)).filter(
    (entry) => typeof entry.value === 'string' && entry.value !== ''
  ).length;
}

export function listRefreshTargets(options: RefreshOptions = {}): RefreshTarget[] {
  const packageRoot = options.packageRoot ?? DEFAULT_PACKAGE_ROOT;
  const layers = options.layer === undefined ? [...LAYERS] : [options.layer];
  const locales =
    options.locale === undefined
      ? REQUIRED_LOCALES.filter((locale) => locale !== SOURCE_LOCALE)
      : [options.locale];

  const targets: RefreshTarget[] = [];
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
      const filePath = overridesPath(packageRoot, layer, locale);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Missing overrides file ${filePath}`);
      }
      const overrideCount = countOverrideLeaves(filePath);
      if (overrideCount === 0) {
        continue;
      }
      targets.push({ layer, locale, filePath, overrideCount });
    }
  }
  return targets;
}

async function uploadTarget(
  target: RefreshTarget,
  config: WeblateConfig,
  fetchImpl: typeof fetch
): Promise<void> {
  const endpoint = joinUrl(
    config.url,
    `/api/translations/${encodeURIComponent(config.project)}/${encodeURIComponent(target.layer)}/${encodeURIComponent(weblateLanguageCode(target.locale))}/file/`
  );
  const body = new FormData();
  body.set('method', 'translate');
  body.set('conflicts', 'replace-translated');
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
      `Weblate override refresh failed for ${target.layer}/${target.locale} (${response.status}): ${redactSecret(text, config.token)}`
    );
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !('task_url' in payload)) {
    throw new Error(
      `Weblate override refresh for ${target.layer}/${target.locale} did not return task_url`
    );
  }
  const taskUrl = payload.task_url;
  if (typeof taskUrl !== 'string' || taskUrl === '') {
    throw new Error(
      `Weblate override refresh for ${target.layer}/${target.locale} returned an empty task_url`
    );
  }
  await pollTask(taskUrl, config.token, fetchImpl);
}

export async function refreshOverrides(options: RefreshOptions = {}): Promise<RefreshTarget[]> {
  const targets = listRefreshTargets(options);

  if (options.dryRun === true) {
    return targets;
  }

  const config = await resolveWeblateConfig(options);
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
    const targets = await refreshOverrides({ dryRun, layer, locale });
    if (dryRun) {
      console.info(`Dry run: ${targets.length} override files would be uploaded as translated`);
      for (const target of targets) {
        console.info(
          `- ${target.layer}/${target.locale}: ${target.overrideCount} keys from ${target.filePath}`
        );
      }
      return;
    }
    console.info(`Refreshed ${targets.length} override files on Weblate`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Weblate override refresh failed';
    console.error(message);
    process.exit(1);
  }
}

if (isCliEntry(import.meta.url)) {
  void main();
}

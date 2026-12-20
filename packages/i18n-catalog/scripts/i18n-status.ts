import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getLeafEntries, getLeafKeys, parseJsonObject } from './catalog-json.js';
import { hasFlag, isCliEntry } from './cli.js';
import { type LayerName, LAYERS, REQUIRED_LOCALES, SOURCE_LOCALE } from './locales.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PACKAGE_ROOT = path.resolve(__dirname, '..');

export type LocaleStatus = {
  locale: string;
  totalKeys: number;
  humanVerified: number;
  needsReview: number;
  verifiedPercent: number;
};

export type LayerLocaleStatus = LocaleStatus & {
  layer: LayerName;
};

export type StatusReport = {
  locales: LocaleStatus[];
  layers?: LayerLocaleStatus[];
};

function layerPath(
  packageRoot: string,
  layer: LayerName,
  section: 'originals' | 'overrides',
  locale: string
): string {
  return path.join(packageRoot, layer, section, `${locale}.json`);
}

function countLayer(
  packageRoot: string,
  layer: LayerName,
  locale: string
): { totalKeys: number; humanVerified: number } {
  const originalsPath = layerPath(packageRoot, layer, 'originals', SOURCE_LOCALE);
  const totalKeys = fs.existsSync(originalsPath)
    ? getLeafKeys(parseJsonObject(originalsPath)).length
    : 0;

  if (locale === SOURCE_LOCALE) {
    return { totalKeys, humanVerified: totalKeys };
  }

  const overridesPath = layerPath(packageRoot, layer, 'overrides', locale);
  if (!fs.existsSync(overridesPath)) {
    return { totalKeys, humanVerified: 0 };
  }

  const humanVerified = getLeafEntries(parseJsonObject(overridesPath)).filter(
    (entry) => typeof entry.value === 'string' && entry.value !== ''
  ).length;

  return { totalKeys, humanVerified };
}

function toStatus(locale: string, totalKeys: number, humanVerified: number): LocaleStatus {
  const needsReview = Math.max(totalKeys - humanVerified, 0);
  const verifiedPercent =
    totalKeys === 0 ? 100 : Math.round((humanVerified / totalKeys) * 1000) / 10;
  return {
    locale,
    totalKeys,
    humanVerified,
    needsReview,
    verifiedPercent: locale === SOURCE_LOCALE ? 100 : verifiedPercent,
  };
}

export function collectStatus(packageRoot = DEFAULT_PACKAGE_ROOT, byLayer = false): StatusReport {
  const locales: LocaleStatus[] = [];
  const layers: LayerLocaleStatus[] = [];

  for (const locale of REQUIRED_LOCALES) {
    let totalKeys = 0;
    let humanVerified = 0;
    for (const layer of LAYERS) {
      const counts = countLayer(packageRoot, layer, locale);
      totalKeys += counts.totalKeys;
      humanVerified += counts.humanVerified;
      if (byLayer) {
        layers.push({
          layer,
          ...toStatus(locale, counts.totalKeys, counts.humanVerified),
        });
      }
    }
    locales.push(toStatus(locale, totalKeys, humanVerified));
  }

  return byLayer ? { locales, layers } : { locales };
}

function formatPercent(value: number): string {
  return `${value}%`;
}

function printReport(report: StatusReport, byLayer: boolean): void {
  console.info('locale\ttotal\thuman-verified\tneeds-review\tverified');
  for (const locale of report.locales) {
    console.info(
      `${locale.locale}\t${locale.totalKeys}\t${locale.humanVerified}\t${locale.needsReview}\t${formatPercent(locale.verifiedPercent)}`
    );
  }

  if (byLayer && report.layers !== undefined) {
    console.info('');
    console.info('layer\tlocale\ttotal\thuman-verified\tneeds-review\tverified');
    for (const row of report.layers) {
      console.info(
        `${row.layer}\t${row.locale}\t${row.totalKeys}\t${row.humanVerified}\t${row.needsReview}\t${formatPercent(row.verifiedPercent)}`
      );
    }
  }
}

function main(): void {
  const args = process.argv.slice(2);
  const byLayer = hasFlag(args, '--by-layer');
  const asJson = hasFlag(args, '--json');
  const report = collectStatus(DEFAULT_PACKAGE_ROOT, byLayer || asJson);

  if (asJson) {
    console.info(JSON.stringify(report, null, 2));
    return;
  }

  printReport(report, byLayer);
}

if (isCliEntry(import.meta.url)) {
  main();
}

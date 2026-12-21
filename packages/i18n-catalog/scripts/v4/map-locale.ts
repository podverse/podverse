import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getLeafEntries, parseJsonObject } from '../catalog-json.js';
import { isCliEntry, readFlagValue } from '../cli.js';
import { LAYERS } from '../locales.js';
import { isV4CanonicalLocale, normalizeV4Locale } from './locale-codes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PACKAGE_ROOT = path.resolve(__dirname, '../..');

export type NextGenEnglishKey = {
  layer: string;
  key: string;
  english: string;
};

export type V4ArchiveVariant = {
  value: string;
  source: string;
  sourceUrl: string;
  weblateState: string;
  changedAt?: string;
};

export type V4ArchiveEntry = {
  component: string;
  legacyKey: string;
  englishSource: string;
  value: string;
  source: string;
  sourceUrl: string;
  weblateState: string;
  changedAt?: string;
  variants?: V4ArchiveVariant[];
};

export type V4ArchiveLocaleFile = {
  locale: string;
  entries: V4ArchiveEntry[];
};

export type MappedArchiveRow = {
  entry: V4ArchiveEntry;
  nextGenKey: string;
  matchKind: 'exact-english' | 'ambiguous' | 'unmatched';
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  return typeof value === 'string' ? value : undefined;
}

function parseVariant(value: unknown): V4ArchiveVariant | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const variantValue = readString(value, 'value');
  const source = readString(value, 'source');
  const sourceUrl = readString(value, 'sourceUrl');
  const weblateState = readString(value, 'weblateState');
  if (
    variantValue === undefined ||
    source === undefined ||
    sourceUrl === undefined ||
    weblateState === undefined
  ) {
    return undefined;
  }
  const variant: V4ArchiveVariant = {
    value: variantValue,
    source,
    sourceUrl,
    weblateState,
  };
  const changedAt = readString(value, 'changedAt');
  if (changedAt !== undefined) {
    variant.changedAt = changedAt;
  }
  return variant;
}

function parseEntry(value: unknown): V4ArchiveEntry | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const component = readString(value, 'component');
  const legacyKey = readString(value, 'legacyKey');
  const englishSource = readString(value, 'englishSource');
  const entryValue = readString(value, 'value');
  const source = readString(value, 'source');
  const sourceUrl = readString(value, 'sourceUrl');
  const weblateState = readString(value, 'weblateState');
  if (
    component === undefined ||
    legacyKey === undefined ||
    englishSource === undefined ||
    entryValue === undefined ||
    source === undefined ||
    sourceUrl === undefined ||
    weblateState === undefined
  ) {
    return undefined;
  }
  const entry: V4ArchiveEntry = {
    component,
    legacyKey,
    englishSource,
    value: entryValue,
    source,
    sourceUrl,
    weblateState,
  };
  const changedAt = readString(value, 'changedAt');
  if (changedAt !== undefined) {
    entry.changedAt = changedAt;
  }
  if (Array.isArray(value.variants)) {
    const variants = value.variants
      .map(parseVariant)
      .filter((variant): variant is V4ArchiveVariant => variant !== undefined);
    if (variants.length > 0) {
      entry.variants = variants;
    }
  }
  return entry;
}

export function parseArchiveLocaleFile(filePath: string): V4ArchiveLocaleFile {
  const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!isRecord(parsed)) {
    throw new Error(`Expected archive object at ${filePath}`);
  }
  const locale = readString(parsed, 'locale');
  if (locale === undefined) {
    throw new Error(`Archive file ${filePath} is missing locale`);
  }
  if (!Array.isArray(parsed.entries)) {
    throw new Error(`Archive file ${filePath} is missing entries[]`);
  }
  const entries = parsed.entries
    .map(parseEntry)
    .filter((entry): entry is V4ArchiveEntry => entry !== undefined);
  return { locale, entries };
}

export function loadNextGenEnglishKeys(packageRoot: string): NextGenEnglishKey[] {
  const keys: NextGenEnglishKey[] = [];
  for (const layer of LAYERS) {
    const filePath = path.join(packageRoot, layer, 'originals', 'en-US.json');
    if (!fs.existsSync(filePath)) {
      continue;
    }
    const originals = parseJsonObject(filePath);
    for (const entry of getLeafEntries(originals)) {
      if (typeof entry.value === 'string') {
        keys.push({ layer, key: entry.key, english: entry.value });
      }
    }
  }
  return keys;
}

function indexEnglish(keys: NextGenEnglishKey[]): Map<string, NextGenEnglishKey[]> {
  const index = new Map<string, NextGenEnglishKey[]>();
  for (const key of keys) {
    const list = index.get(key.english) ?? [];
    list.push(key);
    index.set(key.english, list);
  }
  return index;
}

export function mapArchiveEntries(
  entries: V4ArchiveEntry[],
  nextGenKeys: NextGenEnglishKey[]
): MappedArchiveRow[] {
  const byEnglish = indexEnglish(nextGenKeys);
  return entries.map((entry) => {
    const matches = byEnglish.get(entry.englishSource) ?? byEnglish.get(entry.legacyKey) ?? [];
    if (matches.length === 1) {
      const match = matches[0];
      if (match === undefined) {
        return {
          entry,
          nextGenKey: 'Preserved in archive (no NextGen equivalent)',
          matchKind: 'unmatched',
        };
      }
      return {
        entry,
        nextGenKey: `${match.layer}:${match.key}`,
        matchKind: 'exact-english',
      };
    }
    if (matches.length > 1) {
      return {
        entry,
        nextGenKey: `Preserved in archive (ambiguous NextGen match: ${matches
          .map((match) => `${match.layer}:${match.key}`)
          .join(', ')})`,
        matchKind: 'ambiguous',
      };
    }
    return {
      entry,
      nextGenKey: 'Preserved in archive (no NextGen equivalent)',
      matchKind: 'unmatched',
    };
  });
}

function escapeCell(value: string): string {
  return value.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

export function renderLocaleReport(locale: string, rows: MappedArchiveRow[]): string {
  const mapped = rows.filter((row) => row.matchKind === 'exact-english').length;
  const unmatched = rows.length - mapped;
  const fuzzy = rows.filter((row) => row.entry.weblateState === 'fuzzy').length;
  const conflicts = rows.filter(
    (row) => row.entry.variants !== undefined && row.entry.variants.length > 1
  ).length;

  const lines = [
    `# v4 human translations: ${locale}`,
    '',
    `Archived strings: ${rows.length}. Exact English matches: ${mapped}. Unmatched or ambiguous: ${unmatched}. Fuzzy: ${fuzzy}. Conflicts: ${conflicts}.`,
    '',
    'Fuzzy Weblate strings stay in this archive until a reviewer confirms them. Locale pull requests write verified matches into sparse `overrides/` and leave unmatched strings here.',
    '',
    '| Component | Legacy key | English source | v4 value | Source | Weblate state | NextGen key |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];

  for (const row of rows) {
    const source = `[${row.entry.source}](${row.entry.sourceUrl})`;
    lines.push(
      `| ${escapeCell(row.entry.component)} | ${escapeCell(row.entry.legacyKey)} | ${escapeCell(row.entry.englishSource)} | ${escapeCell(row.entry.value)} | ${source} | ${escapeCell(row.entry.weblateState)} | ${escapeCell(row.nextGenKey)} |`
    );
    if (row.entry.variants !== undefined) {
      for (const variant of row.entry.variants) {
        lines.push(
          `| ${escapeCell(row.entry.component)} | ${escapeCell(row.entry.legacyKey)} variant | ${escapeCell(row.entry.englishSource)} | ${escapeCell(variant.value)} | [${variant.source}](${variant.sourceUrl}) | ${escapeCell(variant.weblateState)} | ${escapeCell(row.nextGenKey)} |`
        );
      }
    }
  }

  lines.push('');
  return lines.join('\n');
}

export function mapLocale(options: { packageRoot?: string; locale: string }): {
  reportPath: string;
  rows: MappedArchiveRow[];
} {
  const packageRoot = options.packageRoot ?? DEFAULT_PACKAGE_ROOT;
  const locale = normalizeV4Locale(options.locale);
  if (!isV4CanonicalLocale(locale) || locale === 'en-US') {
    throw new Error(`Locale ${options.locale} is not a non-English v4 archive locale`);
  }

  const archivePath = path.join(
    packageRoot,
    'archive/v4-human-translations/locales',
    `${locale}.json`
  );
  const archive = parseArchiveLocaleFile(archivePath);
  const rows = mapArchiveEntries(archive.entries, loadNextGenEnglishKeys(packageRoot));
  const reportPath = path.join(
    packageRoot,
    'archive/v4-human-translations/reports',
    `${locale}.md`
  );
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, renderLocaleReport(locale, rows), 'utf8');
  return { reportPath, rows };
}

function main(): void {
  const locale = readFlagValue(process.argv.slice(2), '--locale');
  if (locale === undefined) {
    console.error('Usage: map-locale.ts --locale <code>');
    process.exit(1);
  }
  const result = mapLocale({ locale });
  const mapped = result.rows.filter((row) => row.matchKind === 'exact-english').length;
  console.info(
    `Wrote ${result.reportPath} (${result.rows.length} archived, ${mapped} exact English matches)`
  );
}

if (isCliEntry(import.meta.url)) {
  main();
}

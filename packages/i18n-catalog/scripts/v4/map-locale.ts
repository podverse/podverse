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

export type MatchKind = 'exact-english' | 'normalized-english' | 'ambiguous' | 'unmatched';

export type MappedArchiveRow = {
  entry: V4ArchiveEntry;
  nextGenKey: string;
  matchKind: MatchKind;
  candidates: NextGenEnglishKey[];
};

export function normalizeEnglish(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replaceAll(/[.…]+$/g, '')
    .replaceAll(/[!?:;,]+$/g, '')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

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

function indexEnglish(
  keys: NextGenEnglishKey[],
  normalize: boolean
): Map<string, NextGenEnglishKey[]> {
  const index = new Map<string, NextGenEnglishKey[]>();
  for (const key of keys) {
    const lookup = normalize ? normalizeEnglish(key.english) : key.english;
    const list = index.get(lookup) ?? [];
    list.push(key);
    index.set(lookup, list);
  }
  return index;
}

function lookupMatches(
  entry: V4ArchiveEntry,
  index: Map<string, NextGenEnglishKey[]>,
  normalize: boolean
): NextGenEnglishKey[] {
  const english = normalize ? normalizeEnglish(entry.englishSource) : entry.englishSource;
  const fromEnglish = index.get(english) ?? [];
  if (fromEnglish.length > 0) {
    return fromEnglish;
  }
  const legacyEqualsEnglish = normalize
    ? normalizeEnglish(entry.legacyKey) === normalizeEnglish(entry.englishSource)
    : entry.legacyKey === entry.englishSource;
  if (!legacyEqualsEnglish) {
    return [];
  }
  const legacy = normalize ? normalizeEnglish(entry.legacyKey) : entry.legacyKey;
  return index.get(legacy) ?? [];
}

function candidateLabel(matches: NextGenEnglishKey[]): string {
  return matches.map((match) => `${match.layer}:${match.key}`).join(', ');
}

export function mapArchiveEntries(
  entries: V4ArchiveEntry[],
  nextGenKeys: NextGenEnglishKey[]
): MappedArchiveRow[] {
  const byEnglish = indexEnglish(nextGenKeys, false);
  const byNormalized = indexEnglish(nextGenKeys, true);
  return entries.map((entry) => {
    const exactMatches = lookupMatches(entry, byEnglish, false);
    if (exactMatches.length === 1) {
      const match = exactMatches[0];
      if (match === undefined) {
        return {
          entry,
          nextGenKey: 'Preserved in archive (no NextGen equivalent)',
          matchKind: 'unmatched',
          candidates: [],
        };
      }
      return {
        entry,
        nextGenKey: `${match.layer}:${match.key}`,
        matchKind: 'exact-english',
        candidates: exactMatches,
      };
    }
    if (exactMatches.length > 1) {
      return {
        entry,
        nextGenKey: `Ambiguous NextGen match: ${candidateLabel(exactMatches)}`,
        matchKind: 'ambiguous',
        candidates: exactMatches,
      };
    }

    const normalizedMatches = lookupMatches(entry, byNormalized, true);
    if (normalizedMatches.length === 1) {
      const match = normalizedMatches[0];
      if (match === undefined) {
        return {
          entry,
          nextGenKey: 'Preserved in archive (no NextGen equivalent)',
          matchKind: 'unmatched',
          candidates: [],
        };
      }
      return {
        entry,
        nextGenKey: `${match.layer}:${match.key}`,
        matchKind: 'normalized-english',
        candidates: normalizedMatches,
      };
    }
    if (normalizedMatches.length > 1) {
      return {
        entry,
        nextGenKey: `Ambiguous NextGen match: ${candidateLabel(normalizedMatches)}`,
        matchKind: 'ambiguous',
        candidates: normalizedMatches,
      };
    }
    return {
      entry,
      nextGenKey: 'Preserved in archive (no NextGen equivalent)',
      matchKind: 'unmatched',
      candidates: [],
    };
  });
}

function escapeCell(value: string): string {
  return value.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

export function renderLocaleReport(locale: string, rows: MappedArchiveRow[]): string {
  const exact = rows.filter((row) => row.matchKind === 'exact-english').length;
  const normalized = rows.filter((row) => row.matchKind === 'normalized-english').length;
  const ambiguous = rows.filter((row) => row.matchKind === 'ambiguous').length;
  const unmatched = rows.filter((row) => row.matchKind === 'unmatched').length;
  const fuzzy = rows.filter((row) => row.entry.weblateState === 'fuzzy').length;
  const conflicts = rows.filter(
    (row) => row.entry.variants !== undefined && row.entry.variants.length > 1
  ).length;

  const lines = [
    `# v4 human translations: ${locale}`,
    '',
    `Archived strings: ${rows.length}. Exact English matches: ${exact}. Normalized English matches: ${normalized}. Ambiguous: ${ambiguous}. Unmatched: ${unmatched}. Fuzzy: ${fuzzy}. Conflicts: ${conflicts}.`,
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
  const exact = result.rows.filter((row) => row.matchKind === 'exact-english').length;
  const normalized = result.rows.filter((row) => row.matchKind === 'normalized-english').length;
  console.info(
    `Wrote ${result.reportPath} (${result.rows.length} archived, ${exact} exact English matches, ${normalized} normalized English matches)`
  );
}

if (isCliEntry(import.meta.url)) {
  main();
}

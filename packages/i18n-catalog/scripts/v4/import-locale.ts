import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  getLeafEntries,
  type JsonObject,
  parseJsonObject,
  setValueAtPath,
  valueAtPath,
  writeJsonFile,
} from '../catalog-json.js';
import { hasFlag, isCliEntry, readFlagValue } from '../cli.js';
import { type LayerName, LAYERS } from '../locales.js';
import { adaptLegacyPlaceholders, placeholdersFit } from './adapt-placeholders.js';
import { isV4CanonicalLocale, normalizeV4Locale } from './locale-codes.js';
import {
  loadNextGenEnglishKeys,
  mapArchiveEntries,
  type MappedArchiveRow,
  normalizeEnglish,
  parseArchiveLocaleFile,
  type V4ArchiveEntry,
} from './map-locale.js';
import { applyNextGenCasing, sameIgnoringCase } from './nextgen-casing.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PACKAGE_ROOT = path.resolve(__dirname, '../..');

const WRONG_SENSE_ENGLISH = new Set(['clip', 'balance']);

export type ImportDecisionKind = 'imported' | 'kept-existing-override' | 'skipped';

export type ImportDecision = {
  row: MappedArchiveRow;
  kind: ImportDecisionKind;
  nextGenKeys: string[];
  writtenValue?: string;
  reason: string;
};

export type ImportLocaleResult = {
  locale: string;
  reportPath: string;
  decisions: ImportDecision[];
  importedKeys: number;
  keptOverrides: number;
};

type CatalogSnapshot = {
  english: Map<string, string>;
  originals: Map<string, string>;
  overrides: Map<string, Map<LayerName, JsonObject>>;
};

function catalogId(layer: string, key: string): string {
  return `${layer}:${key}`;
}

function isLayerName(value: string): value is LayerName {
  return LAYERS.some((layer) => layer === value);
}

function isConfirmed(entry: V4ArchiveEntry): boolean {
  return entry.weblateState !== 'fuzzy';
}

function loadCatalog(packageRoot: string, locale: string): CatalogSnapshot {
  const english = new Map<string, string>();
  const originals = new Map<string, string>();
  const overrides = new Map<string, Map<LayerName, JsonObject>>();
  const localeOverrides = new Map<LayerName, JsonObject>();

  for (const layer of LAYERS) {
    const englishPath = path.join(packageRoot, layer, 'originals', 'en-US.json');
    const originalPath = path.join(packageRoot, layer, 'originals', `${locale}.json`);
    const overridePath = path.join(packageRoot, layer, 'overrides', `${locale}.json`);
    const englishJson = parseJsonObject(englishPath);
    const originalJson = fs.existsSync(originalPath) ? parseJsonObject(originalPath) : {};
    const overrideJson = fs.existsSync(overridePath) ? parseJsonObject(overridePath) : {};
    localeOverrides.set(layer, overrideJson);

    for (const entry of getLeafEntries(englishJson)) {
      if (typeof entry.value === 'string') {
        english.set(catalogId(layer, entry.key), entry.value);
      }
    }
    for (const entry of getLeafEntries(originalJson)) {
      if (typeof entry.value === 'string') {
        originals.set(catalogId(layer, entry.key), entry.value);
      }
    }
  }

  overrides.set(locale, localeOverrides);
  return { english, originals, overrides };
}

function existingOverride(
  catalog: CatalogSnapshot,
  locale: string,
  layer: LayerName,
  key: string
): string | undefined {
  const layerOverrides = catalog.overrides.get(locale)?.get(layer);
  if (layerOverrides === undefined) {
    return undefined;
  }
  const value = valueAtPath(layerOverrides, key);
  return typeof value === 'string' && value !== '' ? value : undefined;
}

function isWrongSense(english: string, v4Value: string, original: string, locale: string): boolean {
  if (sameIgnoringCase(v4Value, original, locale)) {
    return false;
  }
  return WRONG_SENSE_ENGLISH.has(english.trim().toLowerCase());
}

function chooseCandidateValue(
  rows: MappedArchiveRow[],
  original: string,
  locale: string
): { value: string; row: MappedArchiveRow } | undefined {
  const confirmed = rows.filter((row) => isConfirmed(row.entry) && row.entry.value.trim() !== '');
  if (confirmed.length === 0) {
    return undefined;
  }

  const canonical = confirmed.filter(
    (row) =>
      row.entry.legacyKey.trim().toLowerCase() === row.entry.englishSource.trim().toLowerCase()
  );
  const pool = canonical.length > 0 ? canonical : confirmed;
  const matchingOriginal = pool.filter((row) =>
    sameIgnoringCase(row.entry.value, original, locale)
  );
  if (matchingOriginal[0] !== undefined) {
    return { value: matchingOriginal[0].entry.value, row: matchingOriginal[0] };
  }

  const uniqueValues: string[] = [];
  for (const candidate of pool) {
    if (!uniqueValues.some((value) => sameIgnoringCase(value, candidate.entry.value, locale))) {
      uniqueValues.push(candidate.entry.value);
    }
  }
  if (uniqueValues.length === 1 && uniqueValues[0] !== undefined && pool[0] !== undefined) {
    return { value: uniqueValues[0], row: pool[0] };
  }
  return undefined;
}

function v4MatchesOtherKeyOriginal(
  catalog: CatalogSnapshot,
  v4Value: string,
  currentId: string,
  currentEnglish: string,
  locale: string
): boolean {
  for (const [id, original] of catalog.originals) {
    if (id === currentId) {
      continue;
    }
    const english = catalog.english.get(id);
    if (english === undefined || sameIgnoringCase(english, currentEnglish, locale)) {
      continue;
    }
    if (sameIgnoringCase(original, v4Value, locale)) {
      return true;
    }
  }
  return false;
}

function slotStillMatches(options: {
  catalog: CatalogSnapshot;
  locale: string;
  matchKind: MappedArchiveRow['matchKind'];
  legacyKey: string;
  englishSource: string;
  english: string;
  original: string;
  v4Value: string;
  currentId: string;
}): boolean {
  const {
    catalog,
    locale,
    matchKind,
    legacyKey,
    englishSource,
    english,
    original,
    v4Value,
    currentId,
  } = options;
  if (sameIgnoringCase(v4Value, original, locale)) {
    return true;
  }
  if (sameIgnoringCase(v4Value, english, locale) && !sameIgnoringCase(original, english, locale)) {
    return false;
  }
  if (matchKind === 'ambiguous') {
    return false;
  }
  if (normalizeEnglish(legacyKey) !== normalizeEnglish(englishSource)) {
    return false;
  }
  if (
    !sameIgnoringCase(original, english, locale) &&
    v4MatchesOtherKeyOriginal(catalog, v4Value, currentId, english, locale)
  ) {
    return false;
  }
  return true;
}

function skipDecision(row: MappedArchiveRow, reason: string): ImportDecision {
  return {
    row,
    kind: 'skipped',
    nextGenKeys: row.candidates.map((candidate) => catalogId(candidate.layer, candidate.key)),
    reason,
  };
}

export function decideImport(
  rows: MappedArchiveRow[],
  catalog: CatalogSnapshot,
  locale: string
): ImportDecision[] {
  const byCandidate = new Map<string, MappedArchiveRow[]>();
  for (const row of rows) {
    for (const candidate of row.candidates) {
      const id = catalogId(candidate.layer, candidate.key);
      const list = byCandidate.get(id) ?? [];
      list.push(row);
      byCandidate.set(id, list);
    }
  }

  return rows.map((row) => {
    if (!isConfirmed(row.entry)) {
      return skipDecision(row, 'fuzzy v4 string stays in the archive');
    }
    if (row.entry.value.trim() === '') {
      return skipDecision(row, 'empty v4 value');
    }
    if (row.matchKind === 'unmatched') {
      return skipDecision(row, 'no NextGen English match');
    }

    const acceptedKeys: string[] = [];
    const skipReasons: string[] = [];
    let writtenValue: string | undefined;
    let keptExisting = false;

    for (const candidate of row.candidates) {
      if (!isLayerName(candidate.layer)) {
        skipReasons.push(`${catalogId(candidate.layer, candidate.key)} is not a catalog layer`);
        continue;
      }
      const id = catalogId(candidate.layer, candidate.key);
      const english = catalog.english.get(id);
      const original = catalog.originals.get(id);
      if (english === undefined || original === undefined) {
        skipReasons.push(`${id} is missing from the NextGen catalog`);
        continue;
      }

      const currentOverride = existingOverride(catalog, locale, candidate.layer, candidate.key);
      if (currentOverride !== undefined) {
        keptExisting = true;
        acceptedKeys.push(id);
        writtenValue = currentOverride;
        continue;
      }

      const competing = byCandidate.get(id) ?? [row];
      const chosen = chooseCandidateValue(competing, original, locale);
      if (chosen === undefined) {
        skipReasons.push(`${id} has conflicting v4 values`);
        continue;
      }
      if (
        chosen.row.entry.value !== row.entry.value &&
        chosen.row.entry.legacyKey !== row.entry.legacyKey
      ) {
        skipReasons.push(`${id} uses another v4 string for the same NextGen key`);
        continue;
      }

      const adapted = adaptLegacyPlaceholders(chosen.value, english).trim();
      const cleaned =
        english.trim().endsWith(':') || english.trim().endsWith('：')
          ? adapted
          : adapted.replace(/[:：]\s*$/u, '').trim();
      if (cleaned === '') {
        skipReasons.push(`${id} empty v4 value`);
        continue;
      }
      if (!placeholdersFit(english, cleaned, locale)) {
        skipReasons.push(`${id} placeholders or XML tags do not match NextGen`);
        continue;
      }
      if (isWrongSense(english, cleaned, original, locale)) {
        skipReasons.push(`${id} v4 sense does not match the NextGen meaning`);
        continue;
      }
      if (
        !slotStillMatches({
          catalog,
          locale,
          matchKind: row.matchKind,
          legacyKey: row.entry.legacyKey,
          englishSource: row.entry.englishSource,
          english,
          original,
          v4Value: cleaned,
          currentId: id,
        })
      ) {
        skipReasons.push(`${id} NextGen slot or meaning diverged`);
        continue;
      }

      acceptedKeys.push(id);
      writtenValue = applyNextGenCasing(cleaned, original, locale);
    }

    if (acceptedKeys.length === 0) {
      return skipDecision(
        row,
        skipReasons[0] ?? 'no NextGen key kept the same meaning and grammatical slot'
      );
    }

    if (keptExisting && acceptedKeys.length === row.candidates.length) {
      return {
        row,
        kind: 'kept-existing-override',
        nextGenKeys: acceptedKeys,
        writtenValue,
        reason: 'kept the post-migration override already on develop',
      };
    }

    return {
      row,
      kind: 'imported',
      nextGenKeys: acceptedKeys,
      writtenValue,
      reason:
        row.matchKind === 'ambiguous'
          ? 'imported onto every NextGen key whose slot still matches'
          : row.matchKind === 'normalized-english'
            ? 'imported after a case or punctuation difference in the English source'
            : 'imported from a confirmed v4 string whose NextGen meaning still matches',
    };
  });
}

function escapeCell(value: string): string {
  return value.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

function decisionLabel(decision: ImportDecision): string {
  if (decision.kind === 'imported') {
    return `Imported into ${decision.nextGenKeys.join(', ')}`;
  }
  if (decision.kind === 'kept-existing-override') {
    return `Kept existing override on ${decision.nextGenKeys.join(', ')}`;
  }
  if (decision.nextGenKeys.length > 0) {
    return `Preserved in archive (${decision.reason}; candidates: ${decision.nextGenKeys.join(', ')})`;
  }
  return `Preserved in archive (${decision.reason})`;
}

export function renderImportReport(locale: string, decisions: ImportDecision[]): string {
  const imported = decisions.filter((decision) => decision.kind === 'imported').length;
  const kept = decisions.filter((decision) => decision.kind === 'kept-existing-override').length;
  const skipped = decisions.filter((decision) => decision.kind === 'skipped').length;
  const fuzzy = decisions.filter((decision) => decision.row.entry.weblateState === 'fuzzy').length;
  const importedKeys = new Set(
    decisions
      .filter(
        (decision) => decision.kind === 'imported' || decision.kind === 'kept-existing-override'
      )
      .flatMap((decision) => decision.nextGenKeys)
  );

  const lines = [
    `# v4 human translations: ${locale}`,
    '',
    `Archived strings: ${decisions.length}. Imported v4 strings: ${imported}. Kept existing overrides: ${kept}. Preserved in archive: ${skipped}. Fuzzy: ${fuzzy}. NextGen override keys after this review: ${importedKeys.size}.`,
    '',
    'This report is the translator review record for the v4 recovery. A confirmed v4 string is imported when the NextGen English still has the same meaning, including case or punctuation differences. An ambiguous label is imported only onto NextGen keys whose current original already matches the v4 text, so the key can be marked human verified. NextGen casing is kept. Fuzzy strings, rewritten English, wrong-sense matches, diverged slots, and v4-only UI stay in the archive. Existing overrides already on develop are left unchanged.',
    '',
    '| Component | Legacy key | English source | v4 value | Source | Weblate state | Match | Decision | Reason |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];

  for (const decision of decisions) {
    const source = `[${decision.row.entry.source}](${decision.row.entry.sourceUrl})`;
    lines.push(
      `| ${escapeCell(decision.row.entry.component)} | ${escapeCell(decision.row.entry.legacyKey)} | ${escapeCell(decision.row.entry.englishSource)} | ${escapeCell(decision.row.entry.value)} | ${source} | ${escapeCell(decision.row.entry.weblateState)} | ${escapeCell(decision.row.matchKind)} | ${escapeCell(decisionLabel(decision))} | ${escapeCell(decision.reason)} |`
    );
  }

  lines.push('');
  return lines.join('\n');
}

function writeOverrides(
  packageRoot: string,
  locale: string,
  catalog: CatalogSnapshot,
  decisions: ImportDecision[]
): number {
  let importedKeys = 0;
  const localeOverrides = catalog.overrides.get(locale);
  if (localeOverrides === undefined) {
    throw new Error(`Missing override snapshot for ${locale}`);
  }

  for (const decision of decisions) {
    if (decision.kind !== 'imported' || decision.writtenValue === undefined) {
      continue;
    }
    for (const id of decision.nextGenKeys) {
      const separator = id.indexOf(':');
      const layer = id.slice(0, separator);
      const key = id.slice(separator + 1);
      if (!isLayerName(layer)) {
        continue;
      }
      if (existingOverride(catalog, locale, layer, key) !== undefined) {
        continue;
      }
      const layerOverrides = localeOverrides.get(layer) ?? {};
      setValueAtPath(layerOverrides, key, decision.writtenValue);
      localeOverrides.set(layer, layerOverrides);
      importedKeys += 1;
    }
  }

  for (const layer of LAYERS) {
    const overridePath = path.join(packageRoot, layer, 'overrides', `${locale}.json`);
    writeJsonFile(overridePath, localeOverrides.get(layer) ?? {});
  }
  return importedKeys;
}

export function importLocale(options: {
  packageRoot?: string;
  locale: string;
  dryRun?: boolean;
}): ImportLocaleResult {
  const packageRoot = options.packageRoot ?? DEFAULT_PACKAGE_ROOT;
  const locale = normalizeV4Locale(options.locale);
  if (!isV4CanonicalLocale(locale) || locale === 'en-US' || locale === 'ia') {
    throw new Error(`Locale ${options.locale} is not a recoverable v4 archive locale`);
  }

  const archivePath = path.join(
    packageRoot,
    'archive/v4-human-translations/locales',
    `${locale}.json`
  );
  const archive = parseArchiveLocaleFile(archivePath);
  const rows = mapArchiveEntries(archive.entries, loadNextGenEnglishKeys(packageRoot));
  const catalog = loadCatalog(packageRoot, locale);
  const decisions = decideImport(rows, catalog, locale);
  const reportPath = path.join(
    packageRoot,
    'archive/v4-human-translations/reports',
    `${locale}.md`
  );

  if (options.dryRun !== true) {
    writeOverrides(packageRoot, locale, catalog, decisions);
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, renderImportReport(locale, decisions), 'utf8');
  }

  const importedKeys = new Set(
    decisions
      .filter((decision) => decision.kind === 'imported')
      .flatMap((decision) => decision.nextGenKeys)
  ).size;
  const keptOverrides = decisions.filter(
    (decision) => decision.kind === 'kept-existing-override'
  ).length;

  return { locale, reportPath, decisions, importedKeys, keptOverrides };
}

function main(): void {
  const args = process.argv.slice(2);
  const locale = readFlagValue(args, '--locale');
  const dryRun = hasFlag(args, '--dry-run');
  if (locale === undefined) {
    console.error('Usage: import-locale.ts --locale <code> [--dry-run]');
    process.exit(1);
  }
  const result = importLocale({ locale, dryRun });
  const imported = result.decisions.filter((decision) => decision.kind === 'imported').length;
  const skipped = result.decisions.filter((decision) => decision.kind === 'skipped').length;
  console.info(
    `${dryRun ? 'Dry run: ' : ''}${result.locale}: ${imported} imported, ${result.keptOverrides} kept existing overrides, ${skipped} preserved in archive, ${result.importedKeys} new override keys`
  );
}

if (isCliEntry(import.meta.url)) {
  main();
}

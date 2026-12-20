export type WeblateState = 'translated' | 'fuzzy' | 'pr';

export type ArchiveComponent = 'podverse-rn' | 'podverse-web' | 'glossary';

export type SourceKind = 'develop' | 'weblate-live' | 'weblate-pr' | 'human-pr';

export type TranslationCandidate = {
  value: string;
  source: string;
  sourceUrl: string;
  weblateState: WeblateState;
  changedAt?: string;
  kind: SourceKind;
  fuzzy: boolean;
};

export type ArchiveVariant = {
  value: string;
  source: string;
  sourceUrl: string;
  weblateState: WeblateState;
  changedAt?: string;
};

export type ArchiveEntry = {
  component: ArchiveComponent;
  legacyKey: string;
  englishSource: string;
  value: string;
  source: string;
  sourceUrl: string;
  weblateState: WeblateState;
  changedAt?: string;
  variants?: ArchiveVariant[];
};

export type MergeKeyInput = {
  component: ArchiveComponent;
  legacyKey: string;
  englishSource: string;
  developValue: string | undefined;
  candidates: TranslationCandidate[];
};

function nonempty(value: string | undefined): value is string {
  return value !== undefined && value !== '';
}

function changedFromDevelop(
  candidate: TranslationCandidate,
  developValue: string | undefined
): boolean {
  if (!nonempty(developValue)) {
    return true;
  }
  return candidate.value !== developValue;
}

function preferLiveWeblate(
  live: TranslationCandidate | undefined,
  weblatePr: TranslationCandidate | undefined
): TranslationCandidate | undefined {
  if (live !== undefined) {
    return live;
  }
  return weblatePr;
}

function uniqueByValue(candidates: TranslationCandidate[]): TranslationCandidate[] {
  const seen = new Set<string>();
  const unique: TranslationCandidate[] = [];
  for (const candidate of candidates) {
    const stamp = `${candidate.value}\0${candidate.source}`;
    if (seen.has(stamp)) {
      continue;
    }
    seen.add(stamp);
    unique.push(candidate);
  }
  return unique;
}

function toVariant(candidate: TranslationCandidate): ArchiveVariant {
  const variant: ArchiveVariant = {
    value: candidate.value,
    source: candidate.source,
    sourceUrl: candidate.sourceUrl,
    weblateState: candidate.weblateState,
  };
  if (candidate.changedAt !== undefined) {
    variant.changedAt = candidate.changedAt;
  }
  return variant;
}

function toEntry(
  input: MergeKeyInput,
  winner: TranslationCandidate,
  variants: TranslationCandidate[] | undefined
): ArchiveEntry {
  const entry: ArchiveEntry = {
    component: input.component,
    legacyKey: input.legacyKey,
    englishSource: input.englishSource,
    value: winner.value,
    source: winner.source,
    sourceUrl: winner.sourceUrl,
    weblateState: winner.weblateState,
  };
  if (winner.changedAt !== undefined) {
    entry.changedAt = winner.changedAt;
  }
  if (variants !== undefined && variants.length > 1) {
    entry.variants = uniqueByValue(variants).map(toVariant);
  }
  return entry;
}

export function mergeTranslationKey(input: MergeKeyInput): ArchiveEntry | undefined {
  const live = preferLiveWeblate(
    input.candidates.find((candidate) => candidate.kind === 'weblate-live'),
    input.candidates.find((candidate) => candidate.kind === 'weblate-pr')
  );

  const working: TranslationCandidate[] = [];
  if (live !== undefined) {
    working.push(live);
  }
  for (const candidate of input.candidates) {
    if (candidate.kind === 'human-pr' || candidate.kind === 'develop') {
      working.push(candidate);
    }
  }

  const nonemptyCandidates = working.filter((candidate) => nonempty(candidate.value));
  if (nonemptyCandidates.length === 0 && !nonempty(input.developValue)) {
    return undefined;
  }

  const deltas = nonemptyCandidates.filter((candidate) =>
    changedFromDevelop(candidate, input.developValue)
  );

  if (deltas.length === 0) {
    const unchanged =
      nonemptyCandidates.find((candidate) => candidate.kind === 'weblate-live') ??
      nonemptyCandidates.find((candidate) => candidate.kind === 'develop') ??
      nonemptyCandidates[0];
    if (unchanged === undefined) {
      return undefined;
    }
    return toEntry(input, unchanged, undefined);
  }

  const distinctValues = new Set(deltas.map((candidate) => candidate.value));
  if (distinctValues.size === 1) {
    const onlyValue = deltas[0];
    if (onlyValue === undefined) {
      return undefined;
    }
    const preferred =
      deltas.find((candidate) => candidate.kind === 'human-pr' && !candidate.fuzzy) ??
      deltas.find((candidate) => candidate.kind === 'weblate-live' && !candidate.fuzzy) ??
      deltas.find((candidate) => !candidate.fuzzy) ??
      onlyValue;
    return toEntry(input, preferred, undefined);
  }

  const weblateDelta = deltas.find(
    (candidate) => candidate.kind === 'weblate-live' || candidate.kind === 'weblate-pr'
  );
  const humanDelta = deltas.find((candidate) => candidate.kind === 'human-pr');

  let winner = deltas[0];
  if (winner === undefined) {
    return undefined;
  }

  if (weblateDelta !== undefined && humanDelta !== undefined) {
    if (weblateDelta.fuzzy && !humanDelta.fuzzy) {
      winner = humanDelta;
    } else if (!weblateDelta.fuzzy && humanDelta.fuzzy) {
      winner = weblateDelta;
    } else if (!weblateDelta.fuzzy) {
      winner = weblateDelta;
    } else {
      winner = humanDelta;
    }
  } else {
    const nonFuzzy = deltas.find((candidate) => !candidate.fuzzy);
    if (nonFuzzy !== undefined) {
      winner = nonFuzzy;
    }
  }

  return toEntry(input, winner, deltas);
}

export function countEntryStates(entries: ArchiveEntry[]): {
  confirmed: number;
  fuzzy: number;
  conflicts: number;
  pr: number;
} {
  let confirmed = 0;
  let fuzzy = 0;
  let conflicts = 0;
  let pr = 0;
  for (const entry of entries) {
    if (entry.variants !== undefined && entry.variants.length > 1) {
      conflicts += 1;
    }
    if (entry.weblateState === 'fuzzy') {
      fuzzy += 1;
    } else if (entry.weblateState === 'pr') {
      pr += 1;
    } else {
      confirmed += 1;
    }
  }
  return { confirmed, fuzzy, conflicts, pr };
}

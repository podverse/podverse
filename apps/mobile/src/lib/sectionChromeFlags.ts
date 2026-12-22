export type SectionChromeEntityKind = 'channel' | 'item';

export type ChannelSectionChromeFlags = {
  hasAbout?: boolean;
  hasBoosts: boolean;
  hasFunding: boolean;
  hasOfficialClips: boolean;
  hasPeople: boolean;
  hasPodroll: boolean;
  hasRemoteItems: boolean;
};

export type ItemSectionChromeFlags = {
  hasBoosts: boolean;
  hasChapters: boolean;
  hasFunding: boolean;
  hasPeople: boolean;
  hasSoundbites: boolean;
  hasSummary?: boolean;
  hasTranscript: boolean;
};

export const EMPTY_CHANNEL_SECTION_CHROME_FLAGS: ChannelSectionChromeFlags = {
  hasBoosts: false,
  hasFunding: false,
  hasOfficialClips: false,
  hasPeople: false,
  hasPodroll: false,
  hasRemoteItems: false,
};

export const EMPTY_ITEM_SECTION_CHROME_FLAGS: ItemSectionChromeFlags = {
  hasBoosts: false,
  hasChapters: false,
  hasFunding: false,
  hasPeople: false,
  hasSoundbites: false,
  hasTranscript: false,
};

export const sectionChromeCacheKey = (kind: SectionChromeEntityKind, idText: string): string => {
  return `${kind}:${idText}`;
};

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
};

const readBooleanFlag = (record: Record<string, unknown>, key: string): boolean => {
  return record[key] === true;
};

/** Missing and non-boolean values stay unknown. Explicit false is a learned absence. */
const readLearnedFlag = (record: Record<string, unknown>, key: string): boolean | undefined => {
  const value = record[key];
  if (value === true || value === false) {
    return value;
  }
  return undefined;
};

export const parseChannelSectionChromeFlags = (value: unknown): ChannelSectionChromeFlags => {
  if (!isPlainRecord(value)) {
    return { ...EMPTY_CHANNEL_SECTION_CHROME_FLAGS };
  }
  const parsed: ChannelSectionChromeFlags = {
    hasBoosts: readBooleanFlag(value, 'hasBoosts'),
    hasFunding: readBooleanFlag(value, 'hasFunding'),
    hasOfficialClips: readBooleanFlag(value, 'hasOfficialClips'),
    hasPeople: readBooleanFlag(value, 'hasPeople'),
    hasPodroll: readBooleanFlag(value, 'hasPodroll'),
    hasRemoteItems: readBooleanFlag(value, 'hasRemoteItems'),
  };
  const hasAbout = readLearnedFlag(value, 'hasAbout');
  if (hasAbout === undefined) {
    return parsed;
  }
  return { ...parsed, hasAbout };
};

export const parseItemSectionChromeFlags = (value: unknown): ItemSectionChromeFlags => {
  if (!isPlainRecord(value)) {
    return { ...EMPTY_ITEM_SECTION_CHROME_FLAGS };
  }
  const parsed: ItemSectionChromeFlags = {
    hasBoosts: readBooleanFlag(value, 'hasBoosts'),
    hasChapters: readBooleanFlag(value, 'hasChapters'),
    hasFunding: readBooleanFlag(value, 'hasFunding'),
    hasPeople: readBooleanFlag(value, 'hasPeople'),
    hasSoundbites: readBooleanFlag(value, 'hasSoundbites'),
    hasTranscript: readBooleanFlag(value, 'hasTranscript'),
  };
  const hasSummary = readLearnedFlag(value, 'hasSummary');
  if (hasSummary === undefined) {
    return parsed;
  }
  return { ...parsed, hasSummary };
};

export const mergeChannelSectionChromeFlags = (
  current: ChannelSectionChromeFlags | null,
  patch: Partial<ChannelSectionChromeFlags>
): ChannelSectionChromeFlags => {
  return {
    ...(current ?? EMPTY_CHANNEL_SECTION_CHROME_FLAGS),
    ...patch,
  };
};

export const mergeItemSectionChromeFlags = (
  current: ItemSectionChromeFlags | null,
  patch: Partial<ItemSectionChromeFlags>
): ItemSectionChromeFlags => {
  return {
    ...(current ?? EMPTY_ITEM_SECTION_CHROME_FLAGS),
    ...patch,
  };
};

const memory = new Map<string, unknown>();

export const hydrateSectionChromeFlagsMemory = (
  rows: readonly { cacheKey: string; flagsJson: string }[]
): void => {
  memory.clear();
  for (const row of rows) {
    if (row.cacheKey.startsWith('item:')) {
      memory.set(row.cacheKey, parseItemSectionChromeFlags(safeParseJson(row.flagsJson)));
    } else {
      memory.set(row.cacheKey, parseChannelSectionChromeFlags(safeParseJson(row.flagsJson)));
    }
  }
};

const safeParseJson = (flagsJson: string): unknown => {
  try {
    const parsed: unknown = JSON.parse(flagsJson);
    return parsed;
  } catch {
    return null;
  }
};

export const getCachedChannelSectionFlags = (idText: string): ChannelSectionChromeFlags | null => {
  const stored = memory.get(sectionChromeCacheKey('channel', idText));
  if (stored === undefined) {
    return null;
  }
  return parseChannelSectionChromeFlags(stored);
};

export const getCachedItemSectionFlags = (idText: string): ItemSectionChromeFlags | null => {
  const stored = memory.get(sectionChromeCacheKey('item', idText));
  if (stored === undefined) {
    return null;
  }
  return parseItemSectionChromeFlags(stored);
};

export const setCachedChannelSectionFlags = (
  idText: string,
  flags: ChannelSectionChromeFlags
): void => {
  memory.set(sectionChromeCacheKey('channel', idText), flags);
};

export const setCachedItemSectionFlags = (idText: string, flags: ItemSectionChromeFlags): void => {
  memory.set(sectionChromeCacheKey('item', idText), flags);
};

/** Drops every cached section chip. The next detail open learns the flags again. */
export const clearSectionChromeFlagsMemory = (): void => {
  memory.clear();
};

export const resetSectionChromeFlagsMemoryForTests = (): void => {
  clearSectionChromeFlagsMemory();
};

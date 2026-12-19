const memory = new Map<string, string>();

export const getClipEpisodeId = (clipId: string): string | null => {
  const cached = memory.get(clipId);
  return cached === undefined ? null : cached;
};

export const rememberClipEpisodeId = (clipId: string, episodeId: string): void => {
  const trimmedClipId = clipId.trim();
  const trimmedEpisodeId = episodeId.trim();
  if (trimmedClipId.length === 0 || trimmedEpisodeId.length === 0) {
    return;
  }
  memory.set(trimmedClipId, trimmedEpisodeId);
};

export const resetClipEpisodeMemoryForTests = (): void => {
  memory.clear();
};

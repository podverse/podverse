export function browseDirectoryListQuery(input: {
  browse: boolean;
  subscribed: boolean;
  term: string | null;
  categoryChosen: boolean;
}): { q: string } | Record<string, never> {
  if (!input.browse || input.subscribed || input.categoryChosen || input.term === null) {
    return {};
  }
  return { q: input.term };
}

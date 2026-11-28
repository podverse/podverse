export const indexedItemsPageTotalPages = (totalCount: number, pageSize: number): number | null => {
  if (totalCount <= 0) {
    return null;
  }
  return Math.max(1, Math.ceil(totalCount / pageSize));
};

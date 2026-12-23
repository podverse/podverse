export type FundingLink = {
  id: number;
  title?: string | null;
  url: string;
};

/**
 * Item screens prefer item-level funding links and fall back to channel-level links when the
 * item has none. Channel screens pass only channel links.
 */
export const resolveFundingLinks = (params: {
  channelFundings?: readonly FundingLink[] | null;
  itemFundings?: readonly FundingLink[] | null;
}): readonly FundingLink[] => {
  const itemFundings = params.itemFundings ?? [];
  if (itemFundings.length > 0) {
    return itemFundings;
  }
  return params.channelFundings ?? [];
};

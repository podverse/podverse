import type { AddByRSSMappedFeed } from '@podverse/parser-mapping';

export type AddByRssFundingLink = {
  id: number;
  title: string | null;
  url: string;
};

/** Channel funding links parsed from one Add by RSS feed bundle. */
export const buildAddByRssFundings = (
  mappedFeed: AddByRSSMappedFeed | null
): AddByRssFundingLink[] => {
  const fundings: AddByRssFundingLink[] = [];
  for (const funding of mappedFeed?.channel.funding ?? []) {
    if (typeof funding.url !== 'string' || funding.url.length === 0) {
      continue;
    }
    fundings.push({
      id: fundings.length + 1,
      title: funding.title ?? null,
      url: funding.url,
    });
  }
  return fundings;
};

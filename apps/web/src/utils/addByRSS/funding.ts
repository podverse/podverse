export type AddByRssFundingSource =
  | {
      channel: {
        funding?: ReadonlyArray<{ title?: string | null; url?: unknown }> | null;
      };
    }
  | null
  | undefined;

export type AddByRssFundingLink = {
  id: number;
  title: string | null;
  url: string;
};

/** Channel funding links parsed from one Add by RSS feed bundle. */
export const buildAddByRssFundings = (mappedFeed: AddByRssFundingSource): AddByRssFundingLink[] => {
  const fundings: AddByRssFundingLink[] = [];
  for (const funding of mappedFeed?.channel.funding ?? []) {
    if (typeof funding.url !== 'string' || funding.url.trim().length === 0) {
      continue;
    }
    const title = funding.title?.trim() ?? '';
    fundings.push({
      id: fundings.length + 1,
      title: title.length > 0 ? title : null,
      url: funding.url.trim(),
    });
  }
  return fundings;
};

import type { AddByRSSResourceData, DTOItemChapter } from '@podverse/helpers';

import { getApiRequestService } from '../../factories/apiRequestService';
import {
  getAddByRSSChaptersTranscriptCredentials,
  getCachedChaptersTranscript,
  getChaptersAndTranscriptUrls,
  mapAddByRSSChaptersToDTOItemChapters,
  setCachedChaptersTranscript,
} from './chaptersTranscript';
import {
  getAddByRSSResourceDataFeedUrl,
  resolveAddByRSSIndexItemFromResourceData,
} from './playFromQueueResource';

const tocChapters = (
  chapters: ReturnType<typeof mapAddByRSSChaptersToDTOItemChapters>
): DTOItemChapter[] => chapters.filter((chapter) => chapter.table_of_contents !== false);

/**
 * Chapters for the Add by RSS item now playing. An empty list means the item has none, or the
 * request failed; the player bar can then appear without a strip.
 */
export async function loadAddByRSSPlayerChapters(params: {
  accountId: string | null;
  idText: string;
  resourceData: AddByRSSResourceData;
}): Promise<DTOItemChapter[]> {
  const resolved = await resolveAddByRSSIndexItemFromResourceData(params.resourceData);
  if (
    resolved === null ||
    !('bundle' in resolved.indexItem) ||
    resolved.indexItem.bundle === undefined ||
    resolved.indexItem.bundle === null
  ) {
    return [];
  }

  const { chaptersFeedUrl, transcriptUrl } = getChaptersAndTranscriptUrls(
    resolved.indexItem.bundle
  );
  if (chaptersFeedUrl === undefined || chaptersFeedUrl === '') {
    return [];
  }

  const cached = getCachedChaptersTranscript(params.idText);
  if (cached !== undefined) {
    return cached.chapters.length > 0
      ? tocChapters(mapAddByRSSChaptersToDTOItemChapters(cached.chapters))
      : [];
  }

  const feedUrl =
    getAddByRSSResourceDataFeedUrl(params.resourceData) ?? resolved.indexItem.feedUrl ?? null;
  const credentials = await getAddByRSSChaptersTranscriptCredentials({
    accountId: params.accountId,
    feedUrl,
    resourceUrls: [chaptersFeedUrl, transcriptUrl],
  });
  const response = await getApiRequestService().reqAccountAddByRSSChaptersTranscript({
    itemIdText: params.idText,
    chaptersFeedUrl,
    transcriptUrl,
    feedUrl: feedUrl ?? undefined,
    ...credentials,
  });
  setCachedChaptersTranscript(params.idText, {
    chapters: response.chapters ?? [],
    transcriptText: response.transcriptText,
  });
  return response.chapters?.length
    ? tocChapters(mapAddByRSSChaptersToDTOItemChapters(response.chapters))
    : [];
}

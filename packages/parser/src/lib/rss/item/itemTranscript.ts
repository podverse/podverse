import type { EntityManager, Item } from '@podverse/orm';
import { ItemTranscriptService } from '@podverse/orm';
import type { Episode as MappingEpisode, Phase4PodcastLiveItem } from '@podverse/parser-mapping';
import { compatItemTranscriptDtos } from '@podverse/parser-mapping';

import { handleParsedManyData } from '../base/handleParsedManyData.js';

export const handleParsedItemTranscript = async (
  parsedItem: MappingEpisode | Phase4PodcastLiveItem,
  item: Item,
  transactionalEntityManager?: EntityManager
) => {
  const itemTranscriptService = new ItemTranscriptService(transactionalEntityManager);
  const itemTranscriptDtos = compatItemTranscriptDtos(parsedItem);
  await handleParsedManyData(item, itemTranscriptService, itemTranscriptDtos);
};

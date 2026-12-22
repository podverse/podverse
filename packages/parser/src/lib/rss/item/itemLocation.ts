import type { EntityManager, Item } from '@podverse/orm';
import { ItemLocationService } from '@podverse/orm';
import type { Episode as MappingEpisode, Phase4PodcastLiveItem } from '@podverse/parser-mapping';
import { compatItemLocationDto } from '@podverse/parser-mapping';

import { handleParsedOneData } from '../base/handleParsedOneData.js';

export const handleParsedItemLocation = async (
  parsedItem: MappingEpisode | Phase4PodcastLiveItem,
  item: Item,
  transactionalEntityManager?: EntityManager
) => {
  const itemLocationService = new ItemLocationService(transactionalEntityManager);
  const itemLocationDto = compatItemLocationDto(parsedItem);
  await handleParsedOneData(item, itemLocationService, itemLocationDto);
};

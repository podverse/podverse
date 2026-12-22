import type { EntityManager, Item } from '@podverse/orm';
import { ItemChatService } from '@podverse/orm';
import type { Episode as MappingEpisode, Phase4PodcastLiveItem } from '@podverse/parser-mapping';
import { compatItemChatDto } from '@podverse/parser-mapping';

import { handleParsedOneData } from '../base/handleParsedOneData.js';

export const handleParsedItemChat = async (
  parsedItem: MappingEpisode | Phase4PodcastLiveItem,
  item: Item,
  transactionalEntityManager?: EntityManager
) => {
  const itemChatService = new ItemChatService(transactionalEntityManager);
  const itemChatDto = compatItemChatDto(parsedItem);
  await handleParsedOneData(item, itemChatService, itemChatDto);
};

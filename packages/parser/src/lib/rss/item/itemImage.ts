import type { EntityManager, Item } from '@podverse/orm';
import { ItemImageService } from '@podverse/orm';
import type { Episode as MappingEpisode, Phase4PodcastLiveItem } from '@podverse/parser-mapping';
import { compatItemImageDtos, itemImagesNotOnChannel } from '@podverse/parser-mapping';

import { handleParsedManyData } from '../base/handleParsedManyData.js';

export const handleParsedItemImage = async (
  parsedItem: MappingEpisode | Phase4PodcastLiveItem,
  item: Item,
  transactionalEntityManager?: EntityManager,
  channelImageUrls: ReadonlySet<string> = new Set()
) => {
  const itemImageService = new ItemImageService(transactionalEntityManager);
  const itemImageDtos = itemImagesNotOnChannel(compatItemImageDtos(parsedItem), channelImageUrls);
  await handleParsedManyData(item, itemImageService, itemImageDtos);
};

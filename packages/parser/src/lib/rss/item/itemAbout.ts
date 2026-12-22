import type { EntityManager, Item } from '@podverse/orm';
import { ItemAboutService } from '@podverse/orm';
import type { Episode as MappingEpisode, Phase4PodcastLiveItem } from '@podverse/parser-mapping';
import { compatItemAboutDto } from '@podverse/parser-mapping';

export const handleParsedItemAbout = async (
  parsedItem: MappingEpisode | Phase4PodcastLiveItem,
  item: Item,
  transactionalEntityManager?: EntityManager
) => {
  const itemAboutService = new ItemAboutService(transactionalEntityManager);
  const itemAboutDto = compatItemAboutDto(parsedItem);
  await itemAboutService.update(item, itemAboutDto);
};

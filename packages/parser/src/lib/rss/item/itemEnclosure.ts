import type { EntityManager, Item } from '@podverse/orm';
import {
  ItemEnclosureIntegrityService,
  ItemEnclosureService,
  ItemEnclosureSourceService,
} from '@podverse/orm';
import type { Episode as MappingEpisode, Phase4PodcastLiveItem } from '@podverse/parser-mapping';
import { compatItemEnclosureDtos } from '@podverse/parser-mapping';

export const handleParsedItemEnclosure = async (
  parsedItem: MappingEpisode | Phase4PodcastLiveItem,
  item: Item,
  transactionalEntityManager?: EntityManager
) => {
  const itemEnclosureService = new ItemEnclosureService(transactionalEntityManager);
  const itemEnclosureDtos = compatItemEnclosureDtos(parsedItem);

  if (itemEnclosureDtos.length > 0) {
    for (const itemEnclosureDto of itemEnclosureDtos) {
      const item_enclosure = await itemEnclosureService.update(
        item,
        itemEnclosureDto.item_enclosure
      );

      const itemEnclosureSourceDtos = itemEnclosureDto.item_enclosure_sources;
      if (itemEnclosureSourceDtos.length > 0) {
        const itemEnclosureSourceService = new ItemEnclosureSourceService(
          transactionalEntityManager
        );
        await itemEnclosureSourceService.updateMany(item_enclosure, itemEnclosureSourceDtos);
      } else {
        await itemEnclosureService.deleteAll(item);
      }

      const itemEnclosureIntegrityDto = itemEnclosureDto.item_enclosure_integrity;
      if (itemEnclosureIntegrityDto) {
        const itemEnclosureIntegrityService = new ItemEnclosureIntegrityService(
          transactionalEntityManager
        );
        await itemEnclosureIntegrityService.update(item_enclosure, itemEnclosureIntegrityDto);
      }
    }
  } else {
    await itemEnclosureService.deleteAll(item);
  }
};

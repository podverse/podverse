import type { EntityManager, Item } from '@podverse/orm';
import { ItemLicenseService } from '@podverse/orm';
import type { Episode as MappingEpisode, Phase4PodcastLiveItem } from '@podverse/parser-mapping';
import { compatItemLicenseDto } from '@podverse/parser-mapping';

import { handleParsedOneData } from '../base/handleParsedOneData.js';

export const handleParsedItemLicense = async (
  parsedItem: MappingEpisode | Phase4PodcastLiveItem,
  item: Item,
  transactionalEntityManager?: EntityManager
) => {
  const itemLicenseService = new ItemLicenseService(transactionalEntityManager);
  const itemLicenseDto = compatItemLicenseDto(parsedItem);
  await handleParsedOneData(item, itemLicenseService, itemLicenseDto);
};

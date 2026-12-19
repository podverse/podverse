import { useMemo, useState } from 'react';

import type { DTOChannel, DTOItem } from '@podverse/helpers';
import {
  boostRailCurrencyCode,
  boostRailServiceLabelKey,
  boostRailTabRecipientTypes,
  buildBoostRailTabs,
  resolveBoostRailTab,
} from '@podverse/v4v-helpers';
import {
  isPodverseMetaBoostCurrencySupported,
  resolveMetaBoostFromApiValueMetadata,
} from '@podverse/v4v-metaboost';

type Translator = (key: string, values?: Record<string, string | number>) => string;

type UseBoostSelectionParams = {
  channel: DTOChannel;
  item: DTOItem | null;
  t: Translator;
};

export const useBoostSelection = ({ channel, item, t }: UseBoostSelectionParams) => {
  const railTabs = useMemo(
    () => buildBoostRailTabs(channel.channel_values ?? [], item?.item_values ?? []),
    [channel, item]
  );
  const labeledTabs = railTabs.filter((tab) => boostRailServiceLabelKey(tab.key, 'web') !== null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const resolved = resolveBoostRailTab(labeledTabs, selectedKey);

  const buttonTabs = labeledTabs.flatMap((tab) => {
    const labelKey = boostRailServiceLabelKey(tab.key, 'web');
    if (labelKey === null) {
      return [];
    }
    return [
      {
        key: tab.key,
        label: t(labelKey),
        onClick: () => {
          setSelectedKey(tab.key);
        },
      },
    ];
  });

  const selectedValueKey = resolved?.key ?? null;
  const currencyCode = selectedValueKey === null ? null : boostRailCurrencyCode(selectedValueKey);
  const resolvedMetaBoost = resolveMetaBoostFromApiValueMetadata(channel.channel_meta_boost);
  const supportsPodverseCurrency =
    currencyCode !== null && isPodverseMetaBoostCurrencySupported(currencyCode);
  const metaBoost =
    resolvedMetaBoost !== null && supportsPodverseCurrency ? resolvedMetaBoost.metaBoost : null;

  return {
    buttonTabs,
    channelRecipients: resolved?.channelRecipients ?? [],
    itemRecipients: resolved?.itemRecipients ?? [],
    metaBoost,
    recipientTypes: boostRailTabRecipientTypes(resolved),
    selectedChannelValue: resolved?.channelValue,
    selectedItemValue: resolved?.itemValue ?? undefined,
    selectedKey: resolved?.key ?? '',
    selectedValueKey,
  };
};

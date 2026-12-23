import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OptionListScreen } from '../../components/form';
import { autoDownloadRepository } from '../../data/repositories/autoDownloadRepository';
import {
  AUTO_DOWNLOAD_BACKFILL_COUNT_MAX,
  AUTO_DOWNLOAD_BACKFILL_COUNT_MIN,
  clampAutoDownloadBackfillCount,
  EMPTY_AUTO_DOWNLOAD_OVERRIDE,
} from '../../downloads/autoDownloadSettings';
import type { RootStackParamList } from '../../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'ChannelAutoDownloadBackfill'>;

const BACKFILL_OPTION_IDS = Array.from(
  { length: AUTO_DOWNLOAD_BACKFILL_COUNT_MAX - AUTO_DOWNLOAD_BACKFILL_COUNT_MIN + 1 },
  (_, index) => String(AUTO_DOWNLOAD_BACKFILL_COUNT_MIN + index)
);

/**
 * Per-channel episodes-on-subscribe picker. The option list is the same 1–20 range the global
 * default uses; choosing a count writes the channel override and returns to settings.
 */
export function ChannelAutoDownloadBackfillScreen({ navigation, route }: Props) {
  const { t } = useTranslation();
  const { channelIdText, channelKind, currentCount, source } = route.params;
  const [value, setValue] = useState(String(clampAutoDownloadBackfillCount(currentCount)));

  const options = useMemo(
    () =>
      BACKFILL_OPTION_IDS.map((id) => ({
        label: t('settings.downloads.auto_download_catch_up_count', {
          count: Number(id),
        }),
        testID: `channel-auto-download-backfill-${id}`,
        value: id,
      })),
    [t]
  );

  const handleSelect = useCallback(
    (id: string) => {
      void (async () => {
        const record = await autoDownloadRepository.getByChannelIdText(channelIdText);
        const nextCount = clampAutoDownloadBackfillCount(Number(id));
        setValue(id);
        await autoDownloadRepository.upsertOverride({
          channelIdText,
          channelKind,
          override: {
            ...(record?.override ?? EMPTY_AUTO_DOWNLOAD_OVERRIDE),
            backfillCount: nextCount,
          },
          source,
        });
        navigation.goBack();
      })();
    },
    [channelIdText, channelKind, navigation, source]
  );

  return (
    <OptionListScreen
      onSelect={handleSelect}
      options={options}
      testID="channel-auto-download-backfill-screen"
      value={value}
    />
  );
}

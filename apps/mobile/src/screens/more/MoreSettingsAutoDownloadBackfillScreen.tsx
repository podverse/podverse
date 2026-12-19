import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OptionListScreen } from '../../components/form';
import {
  AUTO_DOWNLOAD_BACKFILL_COUNT_MAX,
  AUTO_DOWNLOAD_BACKFILL_COUNT_MIN,
  clampAutoDownloadBackfillCount,
} from '../../downloads/autoDownloadSettings';
import type { MoreStackParamList } from '../../navigation';
import { readAutoDownloadGlobals, writeAutoDownloadBackfillCount } from '../../prefs/downloadPrefs';

type Props = NativeStackScreenProps<MoreStackParamList, 'MoreSettingsAutoDownloadBackfill'>;

const BACKFILL_OPTION_IDS = Array.from(
  { length: AUTO_DOWNLOAD_BACKFILL_COUNT_MAX - AUTO_DOWNLOAD_BACKFILL_COUNT_MIN + 1 },
  (_, index) => String(AUTO_DOWNLOAD_BACKFILL_COUNT_MIN + index)
);

export function MoreSettingsAutoDownloadBackfillScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const [value, setValue] = useState('1');

  useEffect(() => {
    void (async () => {
      const globals = await readAutoDownloadGlobals();
      setValue(String(globals.backfillCount));
    })();
  }, []);

  const options = useMemo(
    () =>
      BACKFILL_OPTION_IDS.map((id) => ({
        label: t('settings.downloads.auto_download_catch_up_count', {
          count: Number(id),
        }),
        testID: `more-settings-auto-download-backfill-${id}`,
        value: id,
      })),
    [t]
  );

  const handleSelect = useCallback(
    (id: string) => {
      void (async () => {
        await writeAutoDownloadBackfillCount(clampAutoDownloadBackfillCount(Number(id)));
        setValue(id);
        navigation.goBack();
      })();
    },
    [navigation]
  );

  return (
    <OptionListScreen
      onSelect={handleSelect}
      options={options}
      testID="more-settings-auto-download-backfill-screen"
      value={value}
    />
  );
}

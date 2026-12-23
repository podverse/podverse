import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { DTOChannelDownloadFormat } from '@podverse/helpers';

import { channelDownloadFormatRepository } from '../../data/repositories/channelDownloadFormatRepository';
import { channelDownloadFormatStore } from '../../downloads/channelDownloadFormatStore';
import type { DownloadFormatIdentity } from '../../downloads/downloadFormat';
import { downloadFormatIdentityFromChannelFormat } from '../../downloads/downloadFormat';
import type { DownloadFormatChannelNoun } from '../../downloads/downloadFormatChannel';
import { bindTranslate } from '../../i18n/bindTranslate';
import { buildDownloadFormatLabel } from '../../lib/item/enclosureLabel';
import { useTheme } from '../../theme/useTheme';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { SettingsGroup } from '../form';
import { ListRow } from '../primitives/ListRow';
import { DownloadFormatPickerDialog } from './DownloadFormatPickerDialog';

type ChannelDownloadFormatSettingsProps = {
  channelIdText: string;
  channelNoun: DownloadFormatChannelNoun;
  /** Server-derived formats from current channel items that offer a choice. */
  downloadFormats: readonly DTOChannelDownloadFormat[];
  testIDPrefix: string;
};

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    listRowInset: {
      paddingHorizontal: tokens.spacing.lg,
    },
  });

export function ChannelDownloadFormatSettings({
  channelIdText,
  channelNoun,
  downloadFormats,
  testIDPrefix,
}: ChannelDownloadFormatSettingsProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [remembered, setRemembered] = useState<DownloadFormatIdentity | null>(() =>
    channelDownloadFormatStore.get(channelIdText)
  );
  const [pickerVisible, setPickerVisible] = useState(false);

  const reload = useCallback(() => {
    setRemembered(channelDownloadFormatStore.get(channelIdText));
  }, [channelIdText]);

  useEffect(() => {
    reload();
    return channelDownloadFormatStore.subscribe(reload);
  }, [reload]);

  // The server listing only contains formats from items that offer more than one; keep the guard
  // local too so an older payload or a single malformed entry never renders a one-choice picker.
  if (downloadFormats.length < 2) {
    return null;
  }

  const options = downloadFormats.map((format) => ({
    groupKey: format,
    label: buildDownloadFormatLabel(
      downloadFormatIdentityFromChannelFormat(format),
      bindTranslate(t)
    ),
    value: format,
  }));

  return (
    <>
      <SettingsGroup
        spaced
        testID={`${testIDPrefix}-settings-download-format-card`}
        title={t('settings.downloads.download_format')}
      >
        <View style={styles.listRowInset}>
          <ListRow
            paddingVertical={tokens.spacing.lg}
            subtitle={
              remembered === null
                ? t('settings.downloads.download_format_none')
                : buildDownloadFormatLabel(remembered, bindTranslate(t))
            }
            testID={`${testIDPrefix}-settings-download-format`}
            title={t('settings.downloads.download_format')}
          />
          <ListRow
            onPress={() => {
              setPickerVisible(true);
            }}
            paddingVertical={tokens.spacing.lg}
            testID={`${testIDPrefix}-settings-download-format-change`}
            title={t('settings.downloads.download_format_change')}
          />
          {remembered !== null ? (
            <ListRow
              onPress={() => {
                void channelDownloadFormatRepository.remove(channelIdText).then(reload);
              }}
              paddingVertical={tokens.spacing.lg}
              testID={`${testIDPrefix}-settings-download-format-remove`}
              title={t('settings.downloads.download_format_remove')}
            />
          ) : null}
        </View>
      </SettingsGroup>
      <DownloadFormatPickerDialog
        body={null}
        channelNoun={channelNoun}
        confirmLabel={t('settings.downloads.download_format_change')}
        onCancel={() => {
          setPickerVisible(false);
        }}
        onConfirm={(format) => {
          setPickerVisible(false);
          void channelDownloadFormatRepository
            .save(channelIdText, downloadFormatIdentityFromChannelFormat(format))
            .then(reload);
        }}
        options={options}
        showRemember={false}
        testID={`${testIDPrefix}-settings-download-format-picker`}
        visible={pickerVisible}
      />
    </>
  );
}

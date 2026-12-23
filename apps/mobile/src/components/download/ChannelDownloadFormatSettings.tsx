import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { DTOItem } from '@podverse/helpers/dto';

import { channelDownloadFormatRepository } from '../../data/repositories/channelDownloadFormatRepository';
import { loadChannelDownloadItems } from '../../downloads/channelDownloadAll';
import { channelDownloadFormatStore } from '../../downloads/channelDownloadFormatStore';
import type {
  DownloadFormatIdentity,
  SaveableDownloadFormat,
} from '../../downloads/downloadFormat';
import {
  channelHasMultipleDownloadFormats,
  downloadFormatIdentitiesEqual,
  downloadFormatIdentityFromLabeled,
  listSaveableDownloadFormats,
  uniqueDownloadFormats,
} from '../../downloads/downloadFormat';
import type { DownloadFormatChannelNoun } from '../../downloads/downloadFormatChannel';
import { bindTranslate } from '../../i18n/bindTranslate';
import { buildEnclosureLabel } from '../../lib/item/enclosureLabel';
import { useTheme } from '../../theme/useTheme';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { SettingsGroup } from '../form';
import { ListRow } from '../primitives/ListRow';
import { DownloadFormatPickerDialog } from './DownloadFormatPickerDialog';

type ChannelDownloadFormatSettingsProps = {
  channelIdText: string;
  channelNoun: DownloadFormatChannelNoun;
  testIDPrefix: string;
};

const createStyles = ({ tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    listRowInset: {
      paddingHorizontal: tokens.spacing.lg,
    },
  });

const identityLabel = (
  identity: DownloadFormatIdentity,
  items: readonly DTOItem[],
  t: (key: string, values?: Record<string, string | number>) => string
): string => {
  for (const item of items) {
    const match = listSaveableDownloadFormats(item).find((format) =>
      downloadFormatIdentitiesEqual(format.identity, identity)
    );
    if (match !== undefined) {
      return buildEnclosureLabel(match.labeled, t);
    }
  }
  if (identity.title !== null) {
    return identity.title;
  }
  return identity.mediaType === 'video'
    ? t('media_player.source.video')
    : t('media_player.source.audio');
};

const formatsFromItems = (items: readonly DTOItem[]): SaveableDownloadFormat[] => {
  return uniqueDownloadFormats(items).flatMap((identity) => {
    for (const item of items) {
      const match = listSaveableDownloadFormats(item).find((format) =>
        downloadFormatIdentitiesEqual(format.identity, identity)
      );
      if (match !== undefined) {
        return [match];
      }
    }
    return [];
  });
};

export function ChannelDownloadFormatSettings({
  channelIdText,
  channelNoun,
  testIDPrefix,
}: ChannelDownloadFormatSettingsProps) {
  const { t } = useTranslation();
  const { tokens } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [items, setItems] = useState<DTOItem[]>([]);
  const [remembered, setRemembered] = useState<DownloadFormatIdentity | null>(() =>
    channelDownloadFormatStore.get(channelIdText)
  );
  const [pickerVisible, setPickerVisible] = useState(false);

  const reload = useCallback(() => {
    setRemembered(channelDownloadFormatStore.get(channelIdText));
  }, [channelIdText]);

  useEffect(() => {
    reload();
    void loadChannelDownloadItems(channelIdText).then(setItems);
    return channelDownloadFormatStore.subscribe(reload);
  }, [channelIdText, reload]);

  const formats = formatsFromItems(items);

  // Only show this section when at least one item in the channel offers more than one distinct
  // saveable format. A channel whose items each have one file downloads that file directly.
  if (!channelHasMultipleDownloadFormats(items)) {
    return null;
  }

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
                : identityLabel(remembered, items, bindTranslate(t))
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
        formats={formats}
        onCancel={() => {
          setPickerVisible(false);
        }}
        onConfirm={(format) => {
          setPickerVisible(false);
          void channelDownloadFormatRepository
            .save(channelIdText, downloadFormatIdentityFromLabeled(format.labeled))
            .then(reload);
        }}
        showRemember={false}
        testID={`${testIDPrefix}-settings-download-format-picker`}
        visible={pickerVisible}
      />
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { SaveableDownloadFormat } from '../../downloads/downloadFormat';
import type { DownloadFormatChannelNoun } from '../../downloads/downloadFormatChannel';
import { bindTranslate } from '../../i18n/bindTranslate';
import { buildEnclosureLabel } from '../../lib/item/enclosureLabel';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { ConfirmDialog } from '../feedback/ConfirmDialog';
import { SettingsSwitchRow } from '../form';

type DownloadFormatPickerDialogProps = {
  channelNoun: DownloadFormatChannelNoun;
  confirmLabel?: string;
  /** Defaults to the episode picker copy. `null` omits the body (channel-level settings). */
  body?: string | null;
  formats: readonly SaveableDownloadFormat[];
  onCancel: () => void;
  onConfirm: (format: SaveableDownloadFormat, remember: boolean) => void;
  showRemember?: boolean;
  testID: string;
  visible: boolean;
};

const rememberKey = (noun: DownloadFormatChannelNoun): string => {
  switch (noun) {
    case 'album':
      return 'features.download.remember_format_album';
    case 'feed':
      return 'features.download.remember_format_feed';
    case 'podcast':
      return 'features.download.remember_format_podcast';
  }
};

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    list: {
      gap: tokens.spacing.xs,
      marginTop: tokens.spacing.md,
    },
    option: {
      borderColor: themeStyles.border.borderColor,
      borderRadius: tokens.radii.md,
      borderWidth: 1,
      paddingHorizontal: tokens.spacing.md,
      paddingVertical: tokens.spacing.sm,
    },
    optionSelected: {
      borderColor: themeStyles.textPrimary.color,
    },
    optionTitle: {
      ...typography.body,
      color: themeStyles.textPrimary.color,
    },
    optionUri: {
      ...typography.caption,
      color: themeStyles.textSecondary.color,
      marginTop: tokens.spacing.xs,
    },
    remember: {
      marginTop: tokens.spacing.md,
    },
  });

export function DownloadFormatPickerDialog({
  body: bodyProp,
  channelNoun,
  confirmLabel,
  formats,
  onCancel,
  onConfirm,
  showRemember = true,
  testID,
  visible,
}: DownloadFormatPickerDialogProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    if (visible) {
      setSelectedIndex(0);
      setRemember(false);
    }
  }, [visible]);

  const selected = formats[selectedIndex] ?? formats[0];
  const body =
    bodyProp === undefined ? t('features.download.choose_format_body') : (bodyProp ?? undefined);

  const accessory = useMemo(
    () => (
      <View>
        <View style={styles.list} testID={`${testID}-list`}>
          {formats.map((format, index) => {
            const selectedOption = index === selectedIndex;
            const showUri =
              formats.filter((candidate) => candidate.labeled === format.labeled).length > 1;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectedOption }}
                key={`${format.uri}-${index}`}
                onPress={() => {
                  setSelectedIndex(index);
                }}
                style={[styles.option, selectedOption ? styles.optionSelected : null]}
                testID={`${testID}-option-${index}`}
              >
                <Text style={styles.optionTitle}>
                  {buildEnclosureLabel(format.labeled, bindTranslate(t))}
                </Text>
                {showUri ? <Text style={styles.optionUri}>{format.uri}</Text> : null}
              </Pressable>
            );
          })}
        </View>
        {showRemember ? (
          <View style={styles.remember}>
            <SettingsSwitchRow
              inset={false}
              onValueChange={setRemember}
              testID={`${testID}-remember`}
              title={t(rememberKey(channelNoun))}
              value={remember}
            />
          </View>
        ) : null}
      </View>
    ),
    [channelNoun, formats, remember, selectedIndex, showRemember, styles, t, testID]
  );

  return (
    <ConfirmDialog
      accessory={accessory}
      body={body}
      cancelLabel={t('misc.cancel')}
      cancelTestID={`${testID}-cancel`}
      confirmLabel={confirmLabel ?? t('features.download.download')}
      confirmTestID={`${testID}-confirm`}
      onCancel={onCancel}
      onConfirm={() => {
        if (selected === undefined) {
          onCancel();
          return;
        }
        onConfirm(selected, remember);
      }}
      testID={testID}
      title={t('features.download.choose_format_title')}
      visible={visible}
    />
  );
}

import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatHHMMSS } from '@podverse/helpers/time';

import { useTheme } from '../../theme/useTheme';

type ClipTimeCardProps = {
  emptyHintKey: string;
  label: string;
  onCapture: () => void;
  onClear?: () => void;
  onPreview?: () => void;
  previewAccessibilityLabel: string;
  previewTestID: string;
  seconds: number | null;
  testID: string;
};

export function ClipTimeCard({
  emptyHintKey,
  label,
  onCapture,
  onClear,
  onPreview,
  previewAccessibilityLabel,
  previewTestID,
  seconds,
  testID,
}: ClipTimeCardProps) {
  const { t } = useTranslation();
  const { styles: themeStyles, tokens } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        clear: {
          alignSelf: 'flex-start',
          marginTop: tokens.spacing.sm,
          paddingVertical: tokens.spacing.xs,
        },
        clearText: {
          color: tokens.text.link,
          fontSize: 14,
          fontWeight: '700',
        },
        field: {
          backgroundColor: tokens.background.tertiary,
          borderRadius: tokens.radii.md,
          flex: 1,
          paddingHorizontal: tokens.spacing.md,
          paddingVertical: tokens.spacing.md,
        },
        heading: {
          color: tokens.text.link,
          fontSize: 14,
          fontWeight: '700',
          marginBottom: tokens.spacing.sm,
        },
        play: {
          alignItems: 'center',
          height: 44,
          justifyContent: 'center',
          width: 44,
        },
        row: {
          alignItems: 'center',
          flexDirection: 'row',
          gap: tokens.spacing.xs,
        },
        time: {
          color: themeStyles.textPrimary.color,
          fontSize: 22,
          fontWeight: '700',
        },
        valueHint: {
          color: themeStyles.textPlaceholder.color,
          fontSize: 16,
        },
      }),
    [themeStyles, tokens]
  );

  const hasTime = seconds !== null;
  const valueLabel = hasTime ? formatHHMMSS(Math.max(0, seconds)) : t(emptyHintKey);
  const cardAccessibilityLabel = `${label}, ${valueLabel}`;

  return (
    <View>
      <View style={styles.row}>
        <Pressable
          accessibilityLabel={cardAccessibilityLabel}
          accessibilityRole="button"
          onPress={onCapture}
          style={styles.field}
          testID={testID}
        >
          <Text style={styles.heading}>{label}</Text>
          {hasTime ? (
            <Text style={styles.time} testID={`${testID}-value`}>
              {valueLabel}
            </Text>
          ) : (
            <Text style={styles.valueHint} testID={`${testID}-hint`}>
              {valueLabel}
            </Text>
          )}
        </Pressable>
        {hasTime && onPreview !== undefined ? (
          <Pressable
            accessibilityLabel={previewAccessibilityLabel}
            accessibilityRole="button"
            hitSlop={4}
            onPress={onPreview}
            style={styles.play}
            testID={previewTestID}
          >
            <Ionicons color={themeStyles.textPrimary.color} name="play" size={20} />
          </Pressable>
        ) : null}
      </View>
      {hasTime && onClear !== undefined ? (
        <Pressable
          accessibilityLabel={t('features.clip.remove_end_time')}
          accessibilityRole="button"
          onPress={onClear}
          style={styles.clear}
          testID="make-clip-clear-end-time"
        >
          <Text style={styles.clearText}>{t('features.clip.remove_end_time')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

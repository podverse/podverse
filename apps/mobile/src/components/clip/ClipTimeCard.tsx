import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatHHMMSS } from '@podverse/helpers/time';

import { useTheme } from '../../theme/useTheme';

const CLEAR_LINE_HEIGHT = 18;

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
          paddingVertical: tokens.spacing.xs,
        },
        clearSlot: {
          alignItems: 'flex-end',
          justifyContent: 'center',
          marginTop: tokens.spacing.sm,
          minHeight: CLEAR_LINE_HEIGHT + tokens.spacing.xs * 2,
        },
        clearText: {
          color: tokens.text.link,
          fontSize: 14,
          fontWeight: '700',
          lineHeight: CLEAR_LINE_HEIGHT,
        },
        capture: {
          flex: 1,
        },
        field: {
          alignItems: 'center',
          backgroundColor: tokens.background.tertiary,
          borderRadius: tokens.radii.md,
          flexDirection: 'row',
          paddingLeft: tokens.spacing.md,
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
        value: {
          color: themeStyles.textPrimary.color,
          fontSize: 16,
          lineHeight: 22,
        },
        valueEmpty: {
          color: themeStyles.textPlaceholder.color,
        },
      }),
    [themeStyles, tokens]
  );

  const hasTime = seconds !== null;
  const valueLabel = hasTime ? formatHHMMSS(Math.max(0, seconds)) : t(emptyHintKey);
  const cardAccessibilityLabel = `${label}, ${valueLabel}`;

  return (
    <View>
      <View style={styles.field}>
        <Pressable
          accessibilityLabel={cardAccessibilityLabel}
          accessibilityRole="button"
          onPress={onCapture}
          style={styles.capture}
          testID={testID}
        >
          <Text style={styles.heading}>{label}</Text>
          <Text
            style={hasTime ? styles.value : [styles.value, styles.valueEmpty]}
            testID={hasTime ? `${testID}-value` : `${testID}-hint`}
          >
            {valueLabel}
          </Text>
        </Pressable>
        {onPreview !== undefined ? (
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
      {onClear !== undefined ? (
        <View style={styles.clearSlot}>
          {hasTime ? (
            <Pressable
              accessibilityLabel={t('misc.clear')}
              accessibilityRole="button"
              onPress={onClear}
              style={styles.clear}
              testID="make-clip-clear-end-time"
            >
              <Text style={styles.clearText}>{t('misc.clear')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextLayoutEvent } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import { settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { Button } from '../primitives';

export type BoostRecipientTableRow = {
  amount: number;
  id: string;
  label: string;
  percent: number;
  retry: {
    disabled: boolean;
    label: string;
    onPress: () => void;
  } | null;
  status: string | null;
};

type BoostRecipientTableProps = {
  denomination: string | null;
  rows: readonly BoostRecipientTableRow[];
};

const SOFT_BREAK_EVERY = 16;
const SOFT_BREAK = '\u200b';

/** Lets a long address wrap inside the name column. The accessible name stays the raw string. */
const withSoftBreaks = (value: string): string =>
  value.replace(new RegExp(`\\S{${SOFT_BREAK_EVERY},}`, 'g'), (run) => {
    let next = '';
    for (let index = 0; index < run.length; index += SOFT_BREAK_EVERY) {
      if (index > 0) {
        next += SOFT_BREAK;
      }
      next += run.slice(index, index + SOFT_BREAK_EVERY);
    }
    return next;
  });

const inkWidth = (event: TextLayoutEvent): number => {
  const ink = event.nativeEvent.lines.reduce((sum, line) => sum + line.width, 0);
  return Math.ceil(ink + 1);
};

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    amount: {
      ...typography.body,
      color: themeStyles.textPrimary.color,
      flexGrow: 0,
      flexShrink: 0,
      textAlign: 'right',
    },
    group: {
      gap: settingsCardInnerGap(tokens.spacing),
      paddingHorizontal: tokens.spacing.md,
      paddingVertical: tokens.spacing.md,
    },
    groupDivider: {
      borderTopColor: themeStyles.border.borderColor,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    headerRow: {
      borderBottomColor: themeStyles.border.borderColor,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      gap: tokens.spacing.md,
      paddingHorizontal: tokens.spacing.md,
      paddingVertical: tokens.spacing.md,
    },
    headerText: {
      fontWeight: '700',
    },
    name: {
      ...typography.body,
      color: themeStyles.textPrimary.color,
      flex: 1,
      flexShrink: 1,
      minWidth: 0,
    },
    percent: {
      ...typography.body,
      color: themeStyles.textPrimary.color,
      flexGrow: 0,
      flexShrink: 0,
      textAlign: 'right',
    },
    row: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: tokens.spacing.md,
    },
    status: {
      ...typography.body,
      color: themeStyles.textSecondary.color,
    },
    table: {
      borderColor: themeStyles.border.borderColor,
      borderWidth: StyleSheet.hairlineWidth,
    },
  });

/**
 * Recipient, percent, and amount in columns. The name wraps. The numbers stay on one line.
 */
export function BoostRecipientTable({ denomination, rows }: BoostRecipientTableProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [percentWidth, setPercentWidth] = useState(0);
  const [amountWidth, setAmountWidth] = useState(0);

  if (rows.length === 0) {
    return null;
  }

  const reportPercent = (event: TextLayoutEvent) => {
    const next = inkWidth(event);
    setPercentWidth((current) => (next > current ? next : current));
  };
  const reportAmount = (event: TextLayoutEvent) => {
    const next = inkWidth(event);
    setAmountWidth((current) => (next > current ? next : current));
  };
  const recipientHeader =
    rows.length === 1
      ? t('value.recipient.creator_recipient')
      : t('value.recipient.creator_recipients');
  const totalHeader = t('value.total');

  return (
    <View style={styles.table}>
      <View style={styles.headerRow}>
        <Text accessibilityRole="header" style={[styles.name, styles.headerText]}>
          {recipientHeader}
        </Text>
        <Text
          accessibilityRole="header"
          onTextLayout={reportPercent}
          style={[styles.percent, styles.headerText, { minWidth: percentWidth }]}
        >
          %
        </Text>
        <Text
          accessibilityRole="header"
          onTextLayout={reportAmount}
          style={[styles.amount, styles.headerText, { minWidth: amountWidth }]}
        >
          {totalHeader}
        </Text>
      </View>
      {rows.map((row, index) => {
        const spokenAmount =
          denomination !== null && denomination.length > 0
            ? `${row.amount} ${denomination}`
            : String(row.amount);
        return (
          <View
            key={row.id}
            style={index === 0 ? styles.group : [styles.group, styles.groupDivider]}
          >
            <View
              accessibilityLabel={`${row.label}, ${row.percent}%, ${spokenAmount}`}
              accessible
              importantForAccessibility="yes"
              style={styles.row}
              testID={`boost-sheet-recipient-${row.id}`}
            >
              <Text importantForAccessibility="no" style={styles.name}>
                {withSoftBreaks(row.label)}
              </Text>
              <Text
                importantForAccessibility="no"
                onTextLayout={reportPercent}
                style={[styles.percent, { minWidth: percentWidth }]}
              >
                {row.percent}
              </Text>
              <Text
                importantForAccessibility="no"
                onTextLayout={reportAmount}
                style={[styles.amount, { minWidth: amountWidth }]}
              >
                {row.amount}
              </Text>
            </View>
            {row.status !== null ? (
              <Text
                accessibilityLiveRegion="polite"
                style={styles.status}
                testID={`boost-sheet-recipient-${row.id}-status`}
              >
                {row.status}
              </Text>
            ) : null}
            {row.retry !== null ? (
              <Button
                disabled={row.retry.disabled}
                label={row.retry.label}
                onPress={row.retry.onPress}
                size="sm"
                testID={`boost-sheet-recipient-${row.id}-retry`}
                variant="secondary"
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

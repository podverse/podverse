import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextLayoutEvent } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  BoostRecipientDetailKind,
  BoostRecipientDetailSource,
  BoostRecipientTypeKind,
} from '@podverse/v4v-helpers';
import { boostRecipientDetailKinds, boostRecipientTypeKind } from '@podverse/v4v-helpers';

import { settingsCardInnerGap } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { Button } from '../primitives';

export type BoostRecipientTableRow = {
  address: string;
  amount: number;
  customKey: string | null;
  customValue: string | null;
  fee: boolean;
  id: string;
  label: string;
  percent: number;
  retry: {
    disabled: boolean;
    label: string;
    onPress: () => void;
  } | null;
  split: number;
  status: string | null;
  type: string;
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

const detailSource = (row: BoostRecipientTableRow): BoostRecipientDetailSource => ({
  address: row.address,
  customKey: row.customKey,
  customValue: row.customValue,
  fee: row.fee,
  normalizedSplit: row.percent,
  split: row.split,
  type: row.type,
});

const typeLabel = (
  kind: BoostRecipientTypeKind,
  rawType: string,
  t: (key: string) => string
): string => {
  switch (kind) {
    case 'lightningAddress':
      return t('value.recipient.type_lightning_address');
    case 'node':
      return t('value.recipient.type_node');
    case 'other':
      return rawType;
  }
};

const detailLabel = (kind: BoostRecipientDetailKind, t: (key: string) => string): string => {
  switch (kind) {
    case 'address':
      return t('value.recipient.address');
    case 'type':
      return t('value.recipient.type');
    case 'fee':
      return t('value.recipient.fee');
    case 'customKey':
      return t('value.recipient.custom_key');
    case 'customValue':
      return t('value.recipient.custom_value');
    case 'split':
      return t('value.recipient.split');
  }
};

const detailValue = (
  kind: BoostRecipientDetailKind,
  row: BoostRecipientTableRow,
  t: (key: string) => string
): string => {
  switch (kind) {
    case 'address':
      return row.address;
    case 'type':
      return typeLabel(boostRecipientTypeKind(row.type), row.type, t);
    case 'fee':
      return row.fee ? t('value.recipient.fee_yes') : t('value.recipient.fee_no');
    case 'customKey':
      return row.customKey?.trim() ?? '';
    case 'customValue':
      return row.customValue?.trim() ?? '';
    case 'split':
      return String(row.split);
  }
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
    detailLabel: {
      ...typography.body,
      color: themeStyles.textSecondary.color,
    },
    detailLine: {
      gap: tokens.spacing.xs,
    },
    details: {
      gap: tokens.spacing.sm,
    },
    detailsToggle: {
      alignItems: 'center',
      paddingVertical: tokens.spacing.md,
    },
    detailValue: {
      ...typography.body,
      color: themeStyles.textPrimary.color,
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
    link: {
      color: tokens.text.link,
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
    wrap: {
      gap: tokens.spacing.sm,
    },
  });

/**
 * Recipient, percent, and amount in columns. The name wraps. The numbers stay on one line.
 * Address and the other value-tag fields stay hidden until Show More Info.
 */
export function BoostRecipientTable({ denomination, rows }: BoostRecipientTableProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [percentWidth, setPercentWidth] = useState(0);
  const [amountWidth, setAmountWidth] = useState(0);
  const [showDetails, setShowDetails] = useState(false);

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
  const toggleLabel = showDetails
    ? t('value.recipient.show_less_info')
    : t('value.recipient.show_more_info');

  return (
    <View
      style={styles.wrap}
      testID={showDetails ? 'boost-sheet-recipients-expanded' : 'boost-sheet-recipients-compact'}
    >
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
          const details = showDetails
            ? boostRecipientDetailKinds(detailSource(row)).map((kind) => ({
                kind,
                label: detailLabel(kind, t),
                value: detailValue(kind, row, t),
              }))
            : [];
          const spokenDetails = details.map((line) => `${line.label} ${line.value}`).join(', ');
          const spokenRow =
            spokenDetails === ''
              ? `${row.label}, ${row.percent}%, ${spokenAmount}`
              : `${row.label}, ${row.percent}%, ${spokenAmount}, ${spokenDetails}`;
          return (
            <View
              key={row.id}
              style={index === 0 ? styles.group : [styles.group, styles.groupDivider]}
            >
              <View
                accessibilityLabel={spokenRow}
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
              {details.length > 0 ? (
                <View
                  importantForAccessibility="no"
                  style={styles.details}
                  testID={`boost-sheet-recipient-${row.id}-details`}
                >
                  {details.map((line) => (
                    <View key={line.kind} style={styles.detailLine}>
                      <Text style={styles.detailLabel}>{line.label}</Text>
                      <Text style={styles.detailValue}>{withSoftBreaks(line.value)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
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
      <Pressable
        accessibilityLabel={toggleLabel}
        accessibilityRole="button"
        accessibilityState={{ expanded: showDetails }}
        onPress={() => setShowDetails((current) => !current)}
        style={styles.detailsToggle}
        testID="boost-sheet-recipient-more-info"
      >
        <Text style={styles.link}>{toggleLabel}</Text>
      </Pressable>
    </View>
  );
}

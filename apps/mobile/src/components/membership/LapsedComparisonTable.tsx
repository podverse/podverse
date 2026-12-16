import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, Text, View } from 'react-native';

import type { LapsedComparisonRowId } from '@podverse/helpers';

import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';

const TIER_COLUMN_WIDTH = 128;
const CHECKMARK_SIZE = 28;

type LapsedComparisonTableRow = {
  active: boolean;
  expired: boolean;
  id: LapsedComparisonRowId;
  name: string;
};

export type LapsedComparisonTableProps = {
  activeLabel: string;
  availableLabel: string;
  expiredLabel: string;
  featureLabel: string;
  rows: readonly LapsedComparisonTableRow[];
};

type TierMarkProps = {
  accentColor: string;
  available: boolean;
  availableLabel: string;
  cellStyle: ViewStyle;
};

function TierMark({ accentColor, available, availableLabel, cellStyle }: TierMarkProps) {
  return (
    <View accessibilityLabel={available ? availableLabel : undefined} style={cellStyle}>
      {available ? (
        <Ionicons
          accessibilityElementsHidden
          color={accentColor}
          importantForAccessibility="no"
          name="checkmark-sharp"
          size={CHECKMARK_SIZE}
        />
      ) : null}
    </View>
  );
}

export function LapsedComparisonTable({
  activeLabel,
  availableLabel,
  expiredLabel,
  featureLabel,
  rows,
}: LapsedComparisonTableProps) {
  const { styles: themeStyles, tokens } = useTheme();
  const lastRowIndex = rows.length - 1;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        featureCell: {
          ...typography.prose,
          color: themeStyles.textPrimary.color,
          flex: 1,
          minWidth: 0,
          paddingHorizontal: tokens.spacing.md,
          paddingVertical: tokens.spacing.base,
        },
        headerFeature: {
          flex: 1,
          justifyContent: 'center',
          minWidth: 0,
          paddingHorizontal: tokens.spacing.md,
          paddingVertical: tokens.spacing.base,
        },
        headerFeatureLabel: {
          ...typography.subheading,
          color: themeStyles.textPrimary.color,
        },
        headerTier: {
          alignItems: 'center',
          alignSelf: 'stretch',
          borderLeftColor: themeStyles.border.borderColor,
          borderLeftWidth: 1,
          justifyContent: 'center',
          paddingHorizontal: tokens.spacing.sm,
          paddingVertical: tokens.spacing.base,
          width: TIER_COLUMN_WIDTH,
        },
        headerTierLabel: {
          ...typography.subheading,
          color: themeStyles.textPrimary.color,
          textAlign: 'center',
        },
        row: {
          alignItems: 'stretch',
          borderBottomColor: themeStyles.border.borderColor,
          borderBottomWidth: 1,
          flexDirection: 'row',
        },
        rowLast: {
          borderBottomWidth: 0,
        },
        table: {
          borderColor: themeStyles.border.borderColor,
          borderWidth: 1,
        },
        tierCell: {
          alignItems: 'center',
          alignSelf: 'stretch',
          borderLeftColor: themeStyles.border.borderColor,
          borderLeftWidth: 1,
          justifyContent: 'center',
          width: TIER_COLUMN_WIDTH,
        },
      }),
    [themeStyles, tokens]
  );

  return (
    <View testID="lapsed-comparison-table">
      <View style={styles.table}>
        <View style={styles.row}>
          <View style={styles.headerFeature}>
            <Text style={styles.headerFeatureLabel}>{featureLabel}</Text>
          </View>
          <View style={styles.headerTier}>
            <Text style={styles.headerTierLabel}>{expiredLabel}</Text>
          </View>
          <View style={styles.headerTier}>
            <Text style={styles.headerTierLabel}>{activeLabel}</Text>
          </View>
        </View>
        {rows.map((row, index) => (
          <View
            key={row.id}
            style={index === lastRowIndex ? [styles.row, styles.rowLast] : styles.row}
          >
            <Text style={styles.featureCell}>{row.name}</Text>
            <TierMark
              accentColor={tokens.text.accent}
              available={row.expired}
              availableLabel={availableLabel}
              cellStyle={styles.tierCell}
            />
            <TierMark
              accentColor={tokens.text.accent}
              available={row.active}
              availableLabel={availableLabel}
              cellStyle={styles.tierCell}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

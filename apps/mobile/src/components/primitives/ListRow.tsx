import type { ReactNode } from 'react';
import { memo, useMemo } from 'react';
import type { AccessibilityState } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { listRowArtworkGap, listRowVerticalPadding } from '../../theme/screenLayout';
import { typography } from '../../theme/typography';
import { useTheme } from '../../theme/useTheme';
import type { ThemedStylesTheme } from '../../theme/useThemedStyles';
import { useThemedStyles } from '../../theme/useThemedStyles';
import { CountBadge } from './CountBadge';

/** A missing or blank line renders nothing, so an empty string does not reserve height. */
const visibleLine = (value: string | undefined): string | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

export type ListRowProps = {
  title: string;
  /** Optional second line. A blank string renders nothing. */
  subtitle?: string;
  /** Clamp the subtitle. Omit to leave it unbounded. */
  subtitleNumberOfLines?: number;
  /** Optional third line under the subtitle (playlist creator). A blank string renders nothing. */
  meta?: string;
  /** Optional last line in the content column. A blank string renders nothing. */
  footer?: string;
  footerTestID?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Numeric count shown left of `trailing`. Hidden at 0. */
  badgeCount?: number;
  onPress?: () => void;
  /**
   * Marks the row as the current one: highlighted title color and the selected accessibility
   * state.
   */
  isHighlighted?: boolean;
  /** A tap is in flight. The row keeps its name and ignores further presses. */
  busy?: boolean;
  /** Toggle rows report whether the resource is already in this playlist. */
  checked?: boolean;
  accessibilityLabel?: string;
  /**
   * Vertical padding for the row. Top and bottom use this same value. Defaults to
   * `tokens.spacing.base`.
   */
  paddingVertical?: number;
  testID?: string;
  subtitleTestID?: string;
  metaTestID?: string;
};

const rowAccessibilityState = (
  isHighlighted: boolean | undefined,
  busy: boolean | undefined,
  checked: boolean | undefined
): AccessibilityState | undefined => {
  const state: AccessibilityState = {};
  if (isHighlighted === true) {
    state.selected = true;
  }
  if (busy === true) {
    state.busy = true;
  }
  if (checked === true || checked === false) {
    state.checked = checked;
  }
  if (state.selected === true || state.busy === true || state.checked !== undefined) {
    return state;
  }
  return undefined;
};

const createStyles = ({ styles: themeStyles, tokens }: ThemedStylesTheme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: listRowArtworkGap(tokens.spacing),
    },
    content: {
      flex: 1,
      gap: tokens.spacing.sm,
      justifyContent: 'center',
    },
    footer: {
      ...typography.body,
      color: themeStyles.textSecondary.color,
    },
    meta: {
      ...typography.caption,
      color: tokens.text.accent,
      fontWeight: '500',
    },
    subtitle: {
      ...typography.body,
      color: themeStyles.textSecondary.color,
    },
    title: {
      ...typography.subheading,
      color: themeStyles.textPrimary.color,
      fontSize: 19,
      fontWeight: '400',
      lineHeight: 26,
    },
    titleHighlighted: {
      color: tokens.text.highlighted,
    },
    trailingCluster: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.spacing.sm,
    },
  });

/**
 * Themed list row: optional leading node, a title, an optional subtitle, an optional meta line,
 * an optional footer, and an optional trailing node. Renders as a `Pressable` when `onPress` is
 * supplied, else a static `View`. All copy is passed in by the caller (i18n owned upstream);
 * colors/spacing come from theme tokens.
 */
export const ListRow = memo(function ListRow({
  title,
  subtitle,
  subtitleNumberOfLines,
  meta,
  footer,
  footerTestID,
  leading,
  trailing,
  badgeCount,
  onPress,
  isHighlighted,
  busy,
  checked,
  accessibilityLabel,
  paddingVertical,
  testID,
  subtitleTestID,
  metaTestID,
}: ListRowProps) {
  const { tokens } = useTheme();
  const styles = useThemedStyles(createStyles);
  const subtitleLine = visibleLine(subtitle);
  const metaLine = visibleLine(meta);
  const footerLine = visibleLine(footer);
  const paddingTop = paddingVertical ?? tokens.spacing.base;
  const containerPadding = useMemo(() => listRowVerticalPadding(paddingTop), [paddingTop]);
  const accessibilityState = rowAccessibilityState(isHighlighted, busy, checked);

  const badge =
    badgeCount !== undefined && badgeCount > 0 ? (
      <CountBadge
        count={badgeCount}
        testID={testID === undefined ? undefined : `${testID}-badge`}
      />
    ) : null;
  const trailingCluster =
    badge !== null || trailing !== undefined ? (
      <View style={styles.trailingCluster}>
        {badge}
        {trailing}
      </View>
    ) : null;

  const body = (
    <>
      {leading}
      <View style={styles.content}>
        <Text
          style={isHighlighted === true ? [styles.title, styles.titleHighlighted] : styles.title}
        >
          {title}
        </Text>
        {subtitleLine !== undefined ? (
          <Text
            numberOfLines={subtitleNumberOfLines}
            style={styles.subtitle}
            testID={subtitleTestID}
          >
            {subtitleLine}
          </Text>
        ) : null}
        {metaLine !== undefined ? (
          <Text numberOfLines={1} style={styles.meta} testID={metaTestID}>
            {metaLine}
          </Text>
        ) : null}
        {footerLine !== undefined ? (
          <Text numberOfLines={1} style={styles.footer} testID={footerTestID}>
            {footerLine}
          </Text>
        ) : null}
      </View>
      {trailingCluster}
    </>
  );

  // The row stays in the native hierarchy so the title remains inside it.
  if (onPress === undefined) {
    return (
      <View
        accessibilityState={accessibilityState}
        collapsable={false}
        style={[styles.container, containerPadding]}
        testID={testID}
      >
        {body}
      </View>
    );
  }

  // The explicit label replaces the children, so fold the subtitle, meta, footer, and badge in
  // or a screen reader loses them.
  const spokenParts = [title];
  if (subtitleLine !== undefined) {
    spokenParts.push(subtitleLine);
  }
  if (metaLine !== undefined) {
    spokenParts.push(metaLine);
  }
  if (footerLine !== undefined) {
    spokenParts.push(footerLine);
  }
  const defaultLabel = spokenParts.join('. ');
  const labelWithBadge =
    badgeCount !== undefined && badgeCount > 0 ? `${defaultLabel}, ${badgeCount}` : defaultLabel;

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? labelWithBadge}
      accessibilityRole="button"
      accessibilityState={accessibilityState}
      collapsable={false}
      onPress={() => {
        if (busy === true) {
          return;
        }
        onPress();
      }}
      style={[styles.container, containerPadding]}
      testID={testID}
    >
      {body}
    </Pressable>
  );
});

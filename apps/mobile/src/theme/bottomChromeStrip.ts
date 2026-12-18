import type { TextStyle, ViewStyle } from 'react-native';

import type { ThemeTokens } from '@podverse/org-tokens';

import { typography } from './typography';

/**
 * Shared type and height for the slim status strips above the mini player (offline, chapter/clip,
 * membership expiry, download activity). Colors stay per-bar; size and weight do not. The band
 * centers its label and controls.
 */
export const BOTTOM_CHROME_STRIP_ICON_SIZE = 14;

export const BOTTOM_CHROME_STRIP_FONT_SIZE = typography.body.fontSize;

export const BOTTOM_CHROME_STRIP_FONT_WEIGHT: NonNullable<TextStyle['fontWeight']> =
  typography.body.fontWeight;

/** Caption line box so the band stays slim while the glyph size matches body. */
export const BOTTOM_CHROME_STRIP_LINE_HEIGHT = typography.caption.lineHeight;

export function bottomChromeStripHeight(spacing: ThemeTokens['spacing']): number {
  return BOTTOM_CHROME_STRIP_LINE_HEIGHT + 2 * spacing.sm;
}

export function bottomChromeStripTextStyle(): TextStyle {
  return {
    fontSize: BOTTOM_CHROME_STRIP_FONT_SIZE,
    fontWeight: BOTTOM_CHROME_STRIP_FONT_WEIGHT,
    includeFontPadding: false,
    lineHeight: BOTTOM_CHROME_STRIP_LINE_HEIGHT,
    textAlignVertical: 'center',
  };
}

export function bottomChromeStripContainerLayout(
  spacing: ThemeTokens['spacing']
): Pick<ViewStyle, 'alignItems' | 'height' | 'justifyContent' | 'paddingHorizontal'> {
  return {
    alignItems: 'center',
    height: bottomChromeStripHeight(spacing),
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  };
}

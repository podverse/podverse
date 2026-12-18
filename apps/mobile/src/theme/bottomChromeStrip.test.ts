import { describe, expect, it } from 'vitest';

import { getThemeTokens } from '@podverse/org-tokens';

import {
  bottomChromeStripContainerLayout,
  bottomChromeStripHeight,
  bottomChromeStripTextStyle,
} from './bottomChromeStrip';
import { typography } from './typography';

describe('bottom chrome strip', () => {
  it('centers the band and the label', () => {
    const spacing = getThemeTokens('dark').spacing;

    expect(bottomChromeStripContainerLayout(spacing)).toMatchObject({
      alignItems: 'center',
      height: bottomChromeStripHeight(spacing),
      justifyContent: 'center',
    });
    expect(bottomChromeStripTextStyle()).toMatchObject({
      fontSize: typography.body.fontSize,
      includeFontPadding: false,
      lineHeight: typography.caption.lineHeight,
      textAlignVertical: 'center',
    });
  });
});

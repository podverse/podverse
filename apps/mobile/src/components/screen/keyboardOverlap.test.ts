import { describe, expect, it } from 'vitest';

import { focusedFieldScrollDelta, keyboardOverlapPadding } from './keyboardOverlap';

describe('keyboardOverlapPadding', () => {
  it('is zero when the keyboard is hidden', () => {
    expect(
      keyboardOverlapPadding({
        keyboardScreenY: null,
        viewHeight: 800,
        viewPageY: 0,
      })
    ).toBe(0);
  });

  it('is the full keyboard cover when the host reaches the bottom of the window', () => {
    expect(
      keyboardOverlapPadding({
        keyboardScreenY: 500,
        viewHeight: 800,
        viewPageY: 0,
      })
    ).toBe(300);
  });

  it('is the remaining overlap after the window has already resized', () => {
    expect(
      keyboardOverlapPadding({
        keyboardScreenY: 500,
        viewHeight: 520,
        viewPageY: 0,
      })
    ).toBe(20);
  });

  it('is zero when the host already sits above the keyboard', () => {
    expect(
      keyboardOverlapPadding({
        keyboardScreenY: 500,
        viewHeight: 400,
        viewPageY: 0,
      })
    ).toBe(0);
  });
});

describe('focusedFieldScrollDelta', () => {
  it('is zero when the focused field is already inside the viewport', () => {
    expect(
      focusedFieldScrollDelta({
        extraGap: 8,
        fieldHeight: 48,
        fieldPageY: 120,
        viewportHeight: 400,
        viewportPageY: 80,
      })
    ).toBe(0);
  });

  it('scrolls up when the focused field sits under the keyboard', () => {
    expect(
      focusedFieldScrollDelta({
        extraGap: 8,
        fieldHeight: 48,
        fieldPageY: 460,
        viewportHeight: 400,
        viewportPageY: 80,
      })
    ).toBe(36);
  });

  it('scrolls down when the focused field sits above the viewport', () => {
    expect(
      focusedFieldScrollDelta({
        extraGap: 8,
        fieldHeight: 48,
        fieldPageY: 70,
        viewportHeight: 400,
        viewportPageY: 80,
      })
    ).toBe(-18);
  });
});

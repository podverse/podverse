import { describe, expect, it } from 'vitest';

import { clampRatio, savedPlaybackProgressRatio } from './math.js';

describe('clampRatio', () => {
  it('preserves ratios within the inclusive range', () => {
    expect(clampRatio(0)).toBe(0);
    expect(clampRatio(0.5)).toBe(0.5);
    expect(clampRatio(1)).toBe(1);
  });

  it('clamps out-of-range and non-finite values', () => {
    expect(clampRatio(-1)).toBe(0);
    expect(clampRatio(Number.NaN)).toBe(0);
    expect(clampRatio(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampRatio(2)).toBe(1);
  });
});

describe('savedPlaybackProgressRatio', () => {
  it('returns the clamped fraction when position and duration are positive', () => {
    expect(savedPlaybackProgressRatio('30', '100')).toBe(0.3);
    expect(savedPlaybackProgressRatio(150, 100)).toBe(1);
  });

  it('returns null when position is missing, zero, or duration is not a positive length', () => {
    expect(savedPlaybackProgressRatio('0', '100')).toBeNull();
    expect(savedPlaybackProgressRatio(null, '100')).toBeNull();
    expect(savedPlaybackProgressRatio('30', '0')).toBeNull();
    expect(savedPlaybackProgressRatio('30', null)).toBeNull();
    expect(savedPlaybackProgressRatio('nope', '100')).toBeNull();
  });
});

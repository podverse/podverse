import { describe, expect, it } from 'vitest';

import { resolveFullPlayerUtilitySlots } from './fullPlayerUtilitySlots';

describe('resolveFullPlayerUtilitySlots', () => {
  it('places source between sleep and speed, and keeps the device button immediately before More', () => {
    expect(
      resolveFullPlayerUtilitySlots({
        isMusicNowPlaying: false,
        mode: 'local',
        showDevice: true,
        showSource: true,
      })
    ).toEqual(['sleep', 'source', 'speed', 'device', 'more']);
  });

  it('omits source when the item has one labeled enclosure', () => {
    expect(
      resolveFullPlayerUtilitySlots({
        isMusicNowPlaying: false,
        mode: 'local',
        showDevice: false,
        showSource: false,
      })
    ).toEqual(['sleep', 'speed', 'more']);
  });

  it('places source between sleep and shuffle for music', () => {
    expect(
      resolveFullPlayerUtilitySlots({
        isMusicNowPlaying: true,
        mode: 'local',
        showDevice: true,
        showSource: true,
      })
    ).toEqual(['sleep', 'source', 'shuffle', 'repeat', 'device', 'more']);
    expect(
      resolveFullPlayerUtilitySlots({
        isMusicNowPlaying: true,
        mode: 'local',
        showDevice: false,
        showSource: false,
      })
    ).toEqual(['sleep', 'shuffle', 'repeat', 'more']);
  });

  it('ignores source on a remote row and on a remote livestream', () => {
    expect(
      resolveFullPlayerUtilitySlots({
        isMusicNowPlaying: false,
        mode: 'remote',
        showDevice: true,
        showSource: true,
      })
    ).toEqual(['speed', 'device']);
    expect(
      resolveFullPlayerUtilitySlots({
        isMusicNowPlaying: false,
        mode: 'remote',
        showDevice: false,
        showSource: true,
      })
    ).toEqual(['speed']);
    expect(
      resolveFullPlayerUtilitySlots({
        isMusicNowPlaying: false,
        mode: 'remoteLive',
        showDevice: true,
        showSource: true,
      })
    ).toEqual(['device']);
    expect(
      resolveFullPlayerUtilitySlots({
        isMusicNowPlaying: false,
        mode: 'remoteLive',
        showDevice: false,
        showSource: true,
      })
    ).toEqual([]);
  });
});

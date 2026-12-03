import { describe, expect, it } from 'vitest';

import { aboutChipVisibility, summaryChipVisibility } from './summaryChipVisibility';

describe('summaryChipVisibility', () => {
  it('keeps Summary while the item or its notes are still loading and nothing is learned', () => {
    expect(
      summaryChipVisibility({
        itemLoaded: false,
        learned: undefined,
        prose: false,
        settled: false,
      })
    ).toBe('pending');
    expect(
      summaryChipVisibility({
        itemLoaded: true,
        learned: undefined,
        prose: false,
        settled: false,
      })
    ).toBe('pending');
  });

  it('shows Summary from prose or a learned flag before the notes settle', () => {
    expect(
      summaryChipVisibility({ itemLoaded: true, learned: undefined, prose: true, settled: false })
    ).toBe('show');
    expect(
      summaryChipVisibility({ itemLoaded: false, learned: true, prose: false, settled: false })
    ).toBe('show');
  });

  it('hides Summary when it was learned empty, and a settled read replaces that memory', () => {
    expect(
      summaryChipVisibility({ itemLoaded: true, learned: false, prose: false, settled: false })
    ).toBe('hide');
    expect(
      summaryChipVisibility({ itemLoaded: true, learned: true, prose: false, settled: true })
    ).toBe('hide');
    expect(
      summaryChipVisibility({ itemLoaded: true, learned: false, prose: true, settled: true })
    ).toBe('show');
  });
});

describe('aboutChipVisibility', () => {
  it('hides About until the channel arrives unless it was already learned', () => {
    expect(aboutChipVisibility({ channelLoaded: false, learned: undefined, offered: false })).toBe(
      'hide'
    );
    expect(aboutChipVisibility({ channelLoaded: false, learned: false, offered: false })).toBe(
      'hide'
    );
    expect(aboutChipVisibility({ channelLoaded: false, learned: true, offered: false })).toBe(
      'show'
    );
  });

  it('follows the channel once it is loaded', () => {
    expect(aboutChipVisibility({ channelLoaded: true, learned: true, offered: false })).toBe(
      'hide'
    );
    expect(aboutChipVisibility({ channelLoaded: true, learned: false, offered: true })).toBe(
      'show'
    );
  });
});

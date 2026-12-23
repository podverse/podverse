import { describe, expect, it } from 'vitest';

import {
  createTranscriptWindow,
  decideTranscriptFollow,
  expandTranscriptWindowToAll,
  listIndexToTranscriptIndex,
  resolveTranscriptInitialPlacement,
  transcriptIndexToListIndex,
} from './transcriptWindow';

describe('createTranscriptWindow', () => {
  it('anchors the window one cue before a mid-list active cue', () => {
    const window = createTranscriptWindow({
      activeIndex: 500,
      initialRows: 30,
      rowCount: 1000,
      rowHeightEstimate: 64,
    });

    expect(window).toEqual({
      anchored: true,
      bottomSpacerHeight: (1000 - 529) * 64,
      endIndex: 529,
      startIndex: 499,
      topSpacerHeight: 499 * 64,
    });
  });

  it('starts at the first row when the active cue is the first cue or there is no cue', () => {
    expect(
      createTranscriptWindow({ activeIndex: 0, initialRows: 30, rowCount: 100 })
    ).toMatchObject({
      anchored: true,
      endIndex: 30,
      startIndex: 0,
      topSpacerHeight: 0,
    });

    expect(
      createTranscriptWindow({ activeIndex: -1, initialRows: 30, rowCount: 100 })
    ).toMatchObject({
      anchored: false,
      endIndex: 30,
      startIndex: 0,
      topSpacerHeight: 0,
    });
  });

  it('clamps the window end at the row count and handles an empty transcript', () => {
    const tail = createTranscriptWindow({ activeIndex: 98, initialRows: 30, rowCount: 100 });
    expect(tail.startIndex).toBe(97);
    expect(tail.endIndex).toBe(100);
    expect(tail.bottomSpacerHeight).toBe(0);

    expect(createTranscriptWindow({ activeIndex: 5, rowCount: 0 })).toEqual({
      anchored: false,
      bottomSpacerHeight: 0,
      endIndex: 0,
      startIndex: 0,
      topSpacerHeight: 0,
    });
  });
});

describe('expandTranscriptWindowToAll', () => {
  it('clears both spacers without changing whether the window is anchored', () => {
    const window = createTranscriptWindow({ activeIndex: 500, rowCount: 1000 });
    const expanded = expandTranscriptWindowToAll({ rowCount: 1000, window });
    expect(expanded).toEqual({
      anchored: true,
      bottomSpacerHeight: 0,
      endIndex: 1000,
      startIndex: 0,
      topSpacerHeight: 0,
    });
  });
});

describe('resolveTranscriptInitialPlacement', () => {
  it('uses initialScrollIndex for a detail list anchored past row zero', () => {
    const window = createTranscriptWindow({ activeIndex: 500, rowCount: 1000 });
    expect(
      resolveTranscriptInitialPlacement({ activeIndex: 500, dataIndexOffset: 1, window })
    ).toEqual({
      initialContentOffsetY: null,
      initialScrollIndex: 1,
      pendingInitialScrollIndex: null,
    });
  });

  it('defers the row-zero detail anchor to a post-layout scroll', () => {
    const window = createTranscriptWindow({ activeIndex: 0, rowCount: 1000 });
    expect(
      resolveTranscriptInitialPlacement({ activeIndex: 0, dataIndexOffset: 1, window })
    ).toEqual({
      initialContentOffsetY: null,
      initialScrollIndex: undefined,
      pendingInitialScrollIndex: 0,
    });
  });

  it('uses contentOffset for the full player list with no leading data row', () => {
    const window = createTranscriptWindow({ activeIndex: 500, rowCount: 1000 });
    expect(
      resolveTranscriptInitialPlacement({ activeIndex: 500, dataIndexOffset: 0, window })
    ).toEqual({
      initialContentOffsetY: 499 * 64,
      initialScrollIndex: undefined,
      pendingInitialScrollIndex: null,
    });
  });

  it('does not place an unanchored window', () => {
    const window = createTranscriptWindow({ activeIndex: -1, rowCount: 1000 });
    expect(
      resolveTranscriptInitialPlacement({ activeIndex: -1, dataIndexOffset: 1, window })
    ).toEqual({
      initialContentOffsetY: null,
      initialScrollIndex: undefined,
      pendingInitialScrollIndex: null,
    });
  });
});

describe('decideTranscriptFollow', () => {
  const base = {
    activeIndex: 12,
    autoScrollOn: true,
    dataIndexOffset: 1,
    rowCount: 100,
    visible: { endIndex: 10, startIndex: 8 },
    windowEndIndex: 100,
    windowStartIndex: 0,
  };

  it('does nothing when autoscroll is off, there is no visible range, or the active cue is visible', () => {
    expect(decideTranscriptFollow({ ...base, autoScrollOn: false })).toEqual({ kind: 'none' });
    expect(decideTranscriptFollow({ ...base, visible: null })).toEqual({ kind: 'none' });
    expect(decideTranscriptFollow({ ...base, visible: { endIndex: 15, startIndex: 10 } })).toEqual({
      kind: 'none',
    });
  });

  it('scrolls to the previous cue when the active cue is near the visible range', () => {
    expect(decideTranscriptFollow(base)).toEqual({
      kind: 'scroll',
      // Data index: follow bar at 0, transcript cue 11 at 12.
      listIndex: 12,
    });
  });

  it('scrolls to the follow bar when the active cue is row zero and not visible', () => {
    expect(
      decideTranscriptFollow({
        ...base,
        activeIndex: 0,
        visible: { endIndex: 10, startIndex: 5 },
      })
    ).toEqual({ kind: 'scroll', listIndex: 0 });
  });

  it('re-anchors a target outside the current window or too far from the visible range', () => {
    expect(decideTranscriptFollow({ ...base, windowStartIndex: 50, windowEndIndex: 80 })).toEqual({
      kind: 'reanchor',
    });
    expect(decideTranscriptFollow({ ...base, maxSmoothRows: 0 })).toEqual({ kind: 'reanchor' });
  });
});

describe('list/transcript index conversion', () => {
  it('round-trips through the anchored window and follow-bar offset', () => {
    const params = { dataIndexOffset: 1, transcriptIndex: 500, windowStartIndex: 499 };
    const listIndex = transcriptIndexToListIndex(params);
    expect(listIndex).toBe(2);
    expect(
      listIndexToTranscriptIndex({
        dataIndexOffset: 1,
        listIndex,
        windowStartIndex: 499,
      })
    ).toBe(500);
  });
});

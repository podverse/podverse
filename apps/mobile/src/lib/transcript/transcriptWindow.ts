/**
 * Anchored-window math for the mobile transcript list.
 *
 * The list mounts with a small window of real rows around the active cue and fixed-height spacers
 * standing in for rows above and below it. That gives the target row a known offset on the first
 * layout pass, before variable-height rows above it have ever been measured. The rest of the
 * transcript is filled in after the list has painted; `maintainVisibleContentPosition` keeps the
 * visible anchor still as spacer height turns into real rows.
 */

export const TRANSCRIPT_WINDOW_ROW_HEIGHT_ESTIMATE = 64;
export const TRANSCRIPT_WINDOW_INITIAL_ROWS = 30;
export const TRANSCRIPT_WINDOW_MAX_SMOOTH_FOLLOW_ROWS = 20;

export type TranscriptWindowState = {
  startIndex: number;
  /** Exclusive. */
  endIndex: number;
  topSpacerHeight: number;
  bottomSpacerHeight: number;
  /** True when the window starts with the previous cue (or the active cue at row 0). */
  anchored: boolean;
};

export type TranscriptVisibleRange = {
  startIndex: number;
  endIndex: number;
};

export type TranscriptFollowDecision =
  { kind: 'none' } | { kind: 'scroll'; listIndex: number } | { kind: 'reanchor' };

export type TranscriptInitialPlacement = {
  initialScrollIndex: number | undefined;
  pendingInitialScrollIndex: number | null;
  initialContentOffsetY: number | null;
};

export function createTranscriptWindow(params: {
  activeIndex: number;
  rowCount: number;
  rowHeightEstimate?: number;
  initialRows?: number;
}): TranscriptWindowState {
  const rowCount = Math.max(0, params.rowCount);
  const rowHeight = params.rowHeightEstimate ?? TRANSCRIPT_WINDOW_ROW_HEIGHT_ESTIMATE;
  const initialRows = Math.max(1, params.initialRows ?? TRANSCRIPT_WINDOW_INITIAL_ROWS);
  if (rowCount === 0) {
    return {
      anchored: false,
      bottomSpacerHeight: 0,
      endIndex: 0,
      startIndex: 0,
      topSpacerHeight: 0,
    };
  }

  const anchored = params.activeIndex >= 0 && params.activeIndex < rowCount;
  const startIndex = anchored ? Math.max(0, params.activeIndex - 1) : 0;
  const endIndex = Math.min(rowCount, startIndex + initialRows);
  return {
    anchored,
    bottomSpacerHeight: (rowCount - endIndex) * rowHeight,
    endIndex,
    startIndex,
    topSpacerHeight: startIndex * rowHeight,
  };
}

/**
 * Replaces the spacers with the full data set once the anchored window has painted. The window
 * stays anchored because the list uses `maintainVisibleContentPosition`.
 */
export function expandTranscriptWindowToAll(params: {
  window: TranscriptWindowState;
  rowCount: number;
}): TranscriptWindowState {
  const rowCount = Math.max(0, params.rowCount);
  return {
    anchored: params.window.anchored,
    bottomSpacerHeight: 0,
    endIndex: rowCount,
    startIndex: 0,
    topSpacerHeight: 0,
  };
}

/**
 * Placement for the first paint of an anchored window. Detail screens keep the follow bar in the
 * data before the transcript rows, so they use `initialScrollIndex` for the previous cue. The
 * `initialScrollIndex` prop only fires above 0; the row-0 case scrolls to the follow bar once the
 * list has laid out.
 */
export function resolveTranscriptInitialPlacement(params: {
  window: TranscriptWindowState;
  activeIndex: number;
  dataIndexOffset: number;
}): TranscriptInitialPlacement {
  if (!params.window.anchored) {
    return {
      initialContentOffsetY: null,
      initialScrollIndex: undefined,
      pendingInitialScrollIndex: null,
    };
  }

  if (params.dataIndexOffset === 0) {
    return {
      initialContentOffsetY: params.window.topSpacerHeight,
      initialScrollIndex: undefined,
      pendingInitialScrollIndex: null,
    };
  }

  const targetListIndex = Math.max(0, params.activeIndex + params.dataIndexOffset - 1);
  const localIndex = targetListIndex - params.window.startIndex;
  if (localIndex > 0) {
    return {
      initialContentOffsetY: null,
      initialScrollIndex: localIndex,
      pendingInitialScrollIndex: null,
    };
  }
  return {
    initialContentOffsetY: null,
    initialScrollIndex: undefined,
    pendingInitialScrollIndex: localIndex,
  };
}

/**
 * Whether the active cue has left the visible transcript range. Returns `null` when there is
 * nothing to do; otherwise says whether to scroll to the previous-cue target or re-anchor
 * instantly because the target is far outside the rendered/measured window.
 */
export function decideTranscriptFollow(params: {
  activeIndex: number;
  autoScrollOn: boolean;
  dataIndexOffset: number;
  maxSmoothRows?: number;
  rowCount: number;
  visible: TranscriptVisibleRange | null;
  windowEndIndex: number;
  windowStartIndex: number;
}): TranscriptFollowDecision {
  if (!params.autoScrollOn || params.visible === null) {
    return { kind: 'none' };
  }
  if (params.activeIndex < 0 || params.activeIndex >= params.rowCount) {
    return { kind: 'none' };
  }

  const { endIndex: visibleEnd, startIndex: visibleStart } = params.visible;
  if (params.activeIndex >= visibleStart && params.activeIndex <= visibleEnd) {
    return { kind: 'none' };
  }

  if (params.activeIndex < params.windowStartIndex || params.activeIndex >= params.windowEndIndex) {
    return { kind: 'reanchor' };
  }

  const targetTranscriptIndex = Math.max(0, params.activeIndex - 1);
  const targetListIndex =
    Math.max(0, params.activeIndex + params.dataIndexOffset - 1) - params.windowStartIndex;
  const listLength =
    params.dataIndexOffset + Math.max(0, params.windowEndIndex - params.windowStartIndex);
  if (targetListIndex < 0 || targetListIndex >= listLength) {
    return { kind: 'reanchor' };
  }

  const distance =
    targetTranscriptIndex < visibleStart
      ? visibleStart - targetTranscriptIndex
      : targetTranscriptIndex > visibleEnd
        ? targetTranscriptIndex - visibleEnd
        : 0;
  const maxSmoothRows = params.maxSmoothRows ?? TRANSCRIPT_WINDOW_MAX_SMOOTH_FOLLOW_ROWS;
  if (distance > maxSmoothRows) {
    return { kind: 'reanchor' };
  }
  return { kind: 'scroll', listIndex: targetListIndex };
}

export function transcriptIndexToListIndex(params: {
  transcriptIndex: number;
  windowStartIndex: number;
  dataIndexOffset: number;
}): number {
  return params.dataIndexOffset + params.transcriptIndex - params.windowStartIndex;
}

export function listIndexToTranscriptIndex(params: {
  listIndex: number;
  windowStartIndex: number;
  dataIndexOffset: number;
}): number {
  return params.listIndex - params.dataIndexOffset + params.windowStartIndex;
}

import type { RefObject } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FlatList, ListViewToken } from 'react-native';

import {
  createTranscriptWindow,
  decideTranscriptFollow,
  expandTranscriptWindowToAll,
  listIndexToTranscriptIndex,
  resolveTranscriptInitialPlacement,
  type TranscriptVisibleRange,
  type TranscriptWindowState,
} from '../lib/transcript/transcriptWindow';

/** Time after the anchored first paint before the rest of the transcript fills in. */
const TRANSCRIPT_WINDOW_HYDRATE_DELAY_MS = 50;

export type TranscriptListAutoscrollParams<ItemT> = {
  activeIndex: number;
  /**
   * Changes when the item, filter, or tab changes. A new key rebuilds the anchored window around
   * the current cue and remounts the list at that window.
   */
  anchorKey: string;
  autoScrollOn: boolean;
  /**
   * Extra rows before the first cue (sticky follow bar). Cue index `i` is at list index
   * `i + dataIndexOffset`.
   */
  dataIndexOffset: number;
  /** True while the transcript pane is the one on screen. */
  enabled: boolean;
  listRef: RefObject<FlatList<ItemT> | null>;
  /** Number of rows in the filtered transcript. */
  rowCount: number;
};

export type TranscriptListAutoscrollResult = {
  bottomSpacerHeight: number;
  initialContentOffset: { x: number; y: number } | null;
  initialScrollIndex: number | undefined;
  listKey: string;
  maintainVisibleContentPosition: { minIndexForVisible: number } | undefined;
  onScrollToIndexFailed: () => void;
  onViewableItemsChanged: (info: { viewableItems: ListViewToken[] }) => void;
  topSpacerHeight: number;
  viewabilityConfig: { itemVisiblePercentThreshold: number };
  windowEnd: number;
  windowStart: number;
};

type WindowStore = {
  epoch: number;
  initialContentOffset: { x: number; y: number } | null;
  initialScrollIndex: number | undefined;
  pendingInitialScrollIndex: number | null;
  signature: string;
  window: TranscriptWindowState;
};

type LatestValues = {
  activeIndex: number;
  autoScrollOn: boolean;
  dataIndexOffset: number;
  enabled: boolean;
  epoch: number;
  rowCount: number;
  signature: string;
  windowEndIndex: number;
  windowStartIndex: number;
};

function buildWindowStore(params: {
  activeIndex: number;
  dataIndexOffset: number;
  epoch: number;
  rowCount: number;
  signature: string;
}): WindowStore {
  const window = createTranscriptWindow({
    activeIndex: params.activeIndex,
    rowCount: params.rowCount,
  });
  const placement = resolveTranscriptInitialPlacement({
    activeIndex: params.activeIndex,
    dataIndexOffset: params.dataIndexOffset,
    window,
  });
  return {
    epoch: params.epoch,
    initialContentOffset:
      placement.initialContentOffsetY === null
        ? null
        : { x: 0, y: placement.initialContentOffsetY },
    initialScrollIndex: placement.initialScrollIndex,
    pendingInitialScrollIndex: placement.pendingInitialScrollIndex,
    signature: params.signature,
    window,
  };
}

/**
 * Anchors the transcript list around the active cue instead of mounting at row 0 and chasing an
 * unmounted index through `onScrollToIndexFailed`.
 *
 * The initial render contains a small window of real rows around the active cue plus fixed-height
 * spacer space for rows above and below it. The list starts at that window with no animation, then
 * fills in the rest of the transcript after the first paint while
 * `maintainVisibleContentPosition` holds the visible cue in place. During playback the list follows
 * the active cue with a smooth scroll only when the target is already in the rendered window; a far
 * jump or a seek re-anchors instantly instead of walking through intermediate offsets.
 *
 * Pass `onViewableItemsChanged` and `viewabilityConfig` on every render of the list that owns
 * them. FlatList rejects a later change from a missing callback to a present one.
 */
export function useTranscriptListAutoscroll<ItemT>(
  params: TranscriptListAutoscrollParams<ItemT>
): TranscriptListAutoscrollResult {
  const { activeIndex, anchorKey, autoScrollOn, dataIndexOffset, enabled, listRef, rowCount } =
    params;

  const desiredSignature = enabled ? `${anchorKey}:${rowCount}` : `disabled:${anchorKey}`;
  const [stored, setStored] = useState<WindowStore>(() =>
    buildWindowStore({
      activeIndex,
      dataIndexOffset,
      epoch: 0,
      rowCount,
      signature: desiredSignature,
    })
  );

  let current = stored;
  if (stored.signature !== desiredSignature) {
    current = buildWindowStore({
      activeIndex,
      dataIndexOffset,
      epoch: stored.epoch + 1,
      rowCount,
      signature: desiredSignature,
    });
    setStored(current);
  }

  const visibleRangeRef = useRef<TranscriptVisibleRange | null>(null);
  const pendingFollowRef = useRef(false);
  const hydratedEpochRef = useRef(-1);
  const latestRef = useRef<LatestValues>({
    activeIndex,
    autoScrollOn,
    dataIndexOffset,
    enabled,
    epoch: current.epoch,
    rowCount,
    signature: current.signature,
    windowEndIndex: current.window.endIndex,
    windowStartIndex: current.window.startIndex,
  });
  latestRef.current = {
    activeIndex,
    autoScrollOn,
    dataIndexOffset,
    enabled,
    epoch: current.epoch,
    rowCount,
    signature: current.signature,
    windowEndIndex: current.window.endIndex,
    windowStartIndex: current.window.startIndex,
  };

  const visibleEpochRef = useRef(current.epoch);
  if (visibleEpochRef.current !== current.epoch) {
    visibleEpochRef.current = current.epoch;
    visibleRangeRef.current = null;
    pendingFollowRef.current = false;
  }

  const viewabilityConfig = useMemo(
    () => ({
      itemVisiblePercentThreshold: 50,
    }),
    []
  );

  const reanchor = useCallback((): void => {
    const latest = latestRef.current;
    if (!latest.enabled || latest.activeIndex < 0 || latest.rowCount <= 0) {
      return;
    }
    visibleRangeRef.current = null;
    pendingFollowRef.current = false;
    setStored((previous) => {
      const latestNow = latestRef.current;
      if (previous.signature !== latestNow.signature) {
        return previous;
      }
      return buildWindowStore({
        activeIndex: latestNow.activeIndex,
        dataIndexOffset: latestNow.dataIndexOffset,
        epoch: previous.epoch + 1,
        rowCount: latestNow.rowCount,
        signature: latestNow.signature,
      });
    });
  }, []);

  const scrollToIndex = useCallback(
    (index: number): void => {
      const list = listRef.current;
      if (list === null) {
        return;
      }
      list.scrollToIndex({
        animated: true,
        index,
        viewPosition: 0,
      });
    },
    [listRef]
  );

  const runFollow = useCallback((): void => {
    const latest = latestRef.current;
    if (!latest.enabled) {
      return;
    }
    const visible = visibleRangeRef.current;
    if (visible === null) {
      if (latest.autoScrollOn && latest.activeIndex >= 0) {
        pendingFollowRef.current = true;
      }
      return;
    }
    const decision = decideTranscriptFollow({
      activeIndex: latest.activeIndex,
      autoScrollOn: latest.autoScrollOn,
      dataIndexOffset: latest.dataIndexOffset,
      rowCount: latest.rowCount,
      visible,
      windowEndIndex: latest.windowEndIndex,
      windowStartIndex: latest.windowStartIndex,
    });
    if (decision.kind === 'none') {
      return;
    }
    if (decision.kind === 'reanchor') {
      reanchor();
      return;
    }
    scrollToIndex(decision.listIndex);
  }, [reanchor, scrollToIndex]);

  useEffect(() => {
    if (!enabled) {
      pendingFollowRef.current = false;
      return;
    }
    runFollow();
  }, [activeIndex, autoScrollOn, current.epoch, enabled, rowCount, runFollow]);

  useEffect(() => {
    if (!enabled || rowCount <= 0) {
      return;
    }
    if (current.window.startIndex === 0 && current.window.endIndex >= rowCount) {
      return;
    }
    if (hydratedEpochRef.current === current.epoch) {
      return;
    }
    const epoch = current.epoch;
    const signature = current.signature;
    const timer = setTimeout(() => {
      if (latestRef.current.epoch !== epoch) {
        return;
      }
      hydratedEpochRef.current = epoch;
      setStored((previous) => {
        if (previous.signature !== signature || previous.epoch !== epoch) {
          return previous;
        }
        const nextWindow = expandTranscriptWindowToAll({ rowCount, window: previous.window });
        if (
          previous.window.startIndex === nextWindow.startIndex &&
          previous.window.endIndex === nextWindow.endIndex &&
          previous.window.topSpacerHeight === nextWindow.topSpacerHeight &&
          previous.window.bottomSpacerHeight === nextWindow.bottomSpacerHeight
        ) {
          return previous;
        }
        return { ...previous, window: nextWindow };
      });
    }, TRANSCRIPT_WINDOW_HYDRATE_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [
    current.epoch,
    current.signature,
    current.window.endIndex,
    current.window.startIndex,
    enabled,
    rowCount,
  ]);

  useEffect(() => {
    const pendingIndex = current.pendingInitialScrollIndex;
    if (!enabled || pendingIndex === null) {
      return;
    }
    const epoch = current.epoch;
    let cancelled = false;
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        if (cancelled || latestRef.current.epoch !== epoch) {
          return;
        }
        listRef.current?.scrollToIndex({
          animated: false,
          index: pendingIndex,
          viewPosition: 0,
        });
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(outerFrame);
      if (innerFrame !== 0) {
        cancelAnimationFrame(innerFrame);
      }
    };
  }, [current.epoch, current.pendingInitialScrollIndex, enabled, listRef]);

  const onViewableItemsChanged = useCallback(
    (info: { viewableItems: ListViewToken[] }) => {
      const latest = latestRef.current;
      if (!latest.enabled) {
        return;
      }
      const transcriptIndexes = info.viewableItems
        .map((token) => token.index)
        .filter(
          (index): index is number => typeof index === 'number' && index >= latest.dataIndexOffset
        )
        .map((index) =>
          listIndexToTranscriptIndex({
            dataIndexOffset: latest.dataIndexOffset,
            listIndex: index,
            windowStartIndex: latest.windowStartIndex,
          })
        )
        .filter((index) => index >= 0 && index < latest.rowCount);
      const firstIndex = transcriptIndexes[0];
      if (firstIndex === undefined) {
        return;
      }
      let startIndex = firstIndex;
      let endIndex = firstIndex;
      for (const index of transcriptIndexes) {
        if (index < startIndex) {
          startIndex = index;
        }
        if (index > endIndex) {
          endIndex = index;
        }
      }
      visibleRangeRef.current = { endIndex, startIndex };
      if (pendingFollowRef.current) {
        pendingFollowRef.current = false;
        runFollow();
      }
    },
    [runFollow]
  );

  const onScrollToIndexFailed = useCallback((): void => {
    reanchor();
  }, [reanchor]);

  const maintainVisibleContentPosition = useMemo(
    () => (enabled ? { minIndexForVisible: dataIndexOffset } : undefined),
    [dataIndexOffset, enabled]
  );

  return {
    bottomSpacerHeight: current.window.bottomSpacerHeight,
    initialContentOffset: current.initialContentOffset,
    initialScrollIndex: current.initialScrollIndex,
    listKey: `${current.signature}:${current.epoch}`,
    maintainVisibleContentPosition,
    onScrollToIndexFailed,
    onViewableItemsChanged,
    topSpacerHeight: current.window.topSpacerHeight,
    viewabilityConfig,
    windowEnd: current.window.endIndex,
    windowStart: current.window.startIndex,
  };
}

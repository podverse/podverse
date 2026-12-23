'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import type { VirtuosoHandle } from 'react-virtuoso';
import { Virtuoso } from 'react-virtuoso';

import { resolveTranscriptScrollTargetIndex } from '@podverse/helpers/transcript';

export type VirtualizedListProps<T> = {
  items: T[];
  height: number;
  renderItem: (item: T, index: number) => ReactNode;
  highlightedIndex?: number;
  autoScrollOn?: boolean;
};

export function VirtualizedList<T>({
  items,
  height,
  renderItem,
  highlightedIndex,
  autoScrollOn,
}: VirtualizedListProps<T>) {
  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const visibleRangeRef = useRef<{ startIndex: number; endIndex: number } | null>(null);

  const safeItems = items ?? [];
  const itemCount = safeItems.length;

  const isValidIndex =
    itemCount > 0 &&
    highlightedIndex !== undefined &&
    highlightedIndex >= 0 &&
    highlightedIndex < itemCount;

  // Virtuoso mounts with the rows once a transcript arrives. Start it one row before the active
  // cue so the first paint is already anchored there instead of mounting at row 0 and scrolling.
  const initialTopMostItemIndex =
    isValidIndex && highlightedIndex !== undefined ? Math.max(0, highlightedIndex - 1) : 0;

  useEffect(() => {
    if (!autoScrollOn || !virtuosoRef.current || !isValidIndex) {
      return;
    }
    if (highlightedIndex === undefined) {
      return;
    }

    const visible = visibleRangeRef.current;
    if (visible === null) {
      virtuosoRef.current.scrollToIndex({
        index: Math.max(0, highlightedIndex - 1),
        align: 'start',
        // Position before the list has reported a visible range; don't animate the first jump.
        behavior: 'auto',
      });
      return;
    }
    const targetIndex = resolveTranscriptScrollTargetIndex({
      activeIndex: highlightedIndex,
      visibleEndIndex: visible.endIndex,
      visibleStartIndex: visible.startIndex,
    });
    if (targetIndex === null) {
      return;
    }
    virtuosoRef.current.scrollToIndex({
      index: targetIndex,
      align: 'start',
      behavior: 'smooth',
    });
  }, [highlightedIndex, autoScrollOn, isValidIndex]);

  if (itemCount === 0) {
    return <div style={{ height }} />;
  }

  return (
    <Virtuoso
      ref={virtuosoRef}
      initialTopMostItemIndex={initialTopMostItemIndex}
      style={{ height }}
      totalCount={itemCount}
      rangeChanged={(range) => {
        visibleRangeRef.current = {
          endIndex: range.endIndex,
          startIndex: range.startIndex,
        };
      }}
      itemContent={(index: number) => {
        const item = safeItems[index];
        return item ? renderItem(item, index) : null;
      }}
    />
  );
}

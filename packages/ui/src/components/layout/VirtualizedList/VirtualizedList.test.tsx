import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { VirtualizedList } from './VirtualizedList';

const harness = vi.hoisted(() => {
  const capturedProps: Array<Record<string, unknown>> = [];
  const scrollToIndex = vi.fn();
  return { capturedProps, scrollToIndex };
});

vi.mock('react-virtuoso', async () => {
  const React = await import('react');

  const MockVirtuoso = React.forwardRef<
    { scrollToIndex: typeof harness.scrollToIndex },
    Record<string, unknown>
  >(function MockVirtuoso(props, ref) {
    harness.capturedProps.push(props);
    React.useImperativeHandle(
      ref,
      () => ({
        scrollToIndex: harness.scrollToIndex,
      }),
      []
    );
    return React.createElement('div', { 'data-testid': 'virtuoso' });
  });

  return { Virtuoso: MockVirtuoso };
});

const items = Array.from({ length: 100 }, (_, index) => index);
const renderItem = (item: number) => <span>{item}</span>;

beforeEach(() => {
  harness.capturedProps.length = 0;
  harness.scrollToIndex.mockClear();
});

afterEach(() => {
  cleanup();
});

describe('VirtualizedList', () => {
  it('mounts at the cue before the active cue and scrolls instantly before a range exists', () => {
    render(
      <VirtualizedList
        autoScrollOn
        height={400}
        highlightedIndex={50}
        items={items}
        renderItem={renderItem}
      />
    );

    expect(harness.capturedProps[0]?.initialTopMostItemIndex).toBe(49);
    expect(harness.scrollToIndex).toHaveBeenLastCalledWith({
      align: 'start',
      behavior: 'auto',
      index: 49,
    });
  });

  it('uses smooth scrolling only after the list has reported a visible range', () => {
    const { rerender } = render(
      <VirtualizedList
        autoScrollOn
        height={400}
        highlightedIndex={50}
        items={items}
        renderItem={renderItem}
      />
    );
    const rangeChanged = harness.capturedProps[0]?.rangeChanged;
    if (typeof rangeChanged !== 'function') {
      throw new Error('Virtuoso mock did not receive rangeChanged');
    }
    act(() => {
      rangeChanged({ endIndex: 60, startIndex: 50 });
    });
    harness.scrollToIndex.mockClear();

    rerender(
      <VirtualizedList
        autoScrollOn
        height={400}
        highlightedIndex={80}
        items={items}
        renderItem={renderItem}
      />
    );

    expect(harness.scrollToIndex).toHaveBeenLastCalledWith({
      align: 'start',
      behavior: 'smooth',
      index: 79,
    });
  });
});

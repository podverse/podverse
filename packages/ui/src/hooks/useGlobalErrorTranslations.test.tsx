import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useGlobalErrorTranslations } from './useGlobalErrorTranslations';

function deferred(): { promise: Promise<unknown>; resolve: (value: unknown) => void } {
  let resolvePromise: ((value: unknown) => void) | undefined;
  const promise = new Promise<unknown>((resolve) => {
    resolvePromise = resolve;
  });
  if (resolvePromise === undefined) {
    throw new Error('Promise executor did not install a resolve handler');
  }
  return { promise, resolve: resolvePromise };
}

async function settle(
  resolve: (value: unknown) => void,
  value: unknown,
  promise: Promise<unknown>
) {
  await act(async () => {
    resolve(value);
    await promise;
    await Promise.resolve();
  });
}

describe('useGlobalErrorTranslations', () => {
  it('returns English fallbacks until messages load, then the loaded strings', async () => {
    const messages = deferred();
    const loadMessages = vi.fn(() => messages.promise);
    const loadFallback = vi.fn(() => Promise.resolve({}));

    const { result } = renderHook(() => useGlobalErrorTranslations(loadMessages, loadFallback));

    expect(result.current.tErrors('global_title')).toBe('Application Error');
    expect(result.current.tMisc('try_again')).toBe('Try Again');
    expect(result.current.tErrors('not_a_key')).toBe('not_a_key');

    await settle(
      messages.resolve,
      {
        default: {
          errors: { global_title: 'Título' },
          misc: { try_again: 'Reintentar' },
        },
      },
      messages.promise
    );

    expect(result.current.tErrors('global_title')).toBe('Título');
    expect(result.current.tMisc('try_again')).toBe('Reintentar');
  });

  it('returns the key when a loaded misc value is not a string', async () => {
    const messages = deferred();
    const loadMessages = vi.fn(() => messages.promise);
    const loadFallback = vi.fn(() => Promise.resolve({}));

    const { result } = renderHook(() => useGlobalErrorTranslations(loadMessages, loadFallback));

    await settle(
      messages.resolve,
      {
        default: {
          errors: { global_title: 'Título' },
          misc: { try_again: { label: 'nope' } },
        },
      },
      messages.promise
    );

    expect(result.current.tMisc('try_again')).toBe('try_again');
  });

  it('calls loadMessages once when the hook rerenders with new loaders', () => {
    const loadMessages = vi.fn(() => Promise.resolve({ default: { errors: {}, misc: {} } }));
    const loadFallback = vi.fn(() => Promise.resolve({}));

    const { rerender } = renderHook(
      ({
        messages,
        fallback,
      }: {
        messages: (locale: string) => Promise<unknown>;
        fallback: () => Promise<unknown>;
      }) => useGlobalErrorTranslations(messages, fallback),
      { initialProps: { messages: loadMessages, fallback: loadFallback } }
    );

    expect(loadMessages).toHaveBeenCalledTimes(1);

    rerender({
      messages: vi.fn(() => Promise.resolve({ default: { errors: {}, misc: {} } })),
      fallback: vi.fn(() => Promise.resolve({})),
    });

    expect(loadMessages).toHaveBeenCalledTimes(1);
  });
});

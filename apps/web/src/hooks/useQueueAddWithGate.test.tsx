import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useQueueAddWithGate } from './useQueueAddWithGate';

const hoisted = vi.hoisted(() => ({
  blockUnlessFeature: vi.fn(),
  tryHandleMembershipGateError: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock('./useMembershipGate', () => ({
  useMembershipGate: () => ({
    blockUnlessFeature: hoisted.blockUnlessFeature,
    tryHandleMembershipGateError: hoisted.tryHandleMembershipGateError,
  }),
}));

vi.mock('../components/Toast/Toast', () => ({
  showToast: hoisted.showToast,
}));

const messages = {
  success: 'Added to Queue',
  error: 'Error Adding to Queue',
};

describe('useQueueAddWithGate', () => {
  beforeEach(() => {
    hoisted.blockUnlessFeature.mockReset();
    hoisted.tryHandleMembershipGateError.mockReset();
    hoisted.showToast.mockReset();
  });

  it('when blockUnlessFeature returns true, the action is not called and no toast runs', async () => {
    hoisted.blockUnlessFeature.mockReturnValue(true);
    const action = vi.fn(() => Promise.resolve());
    const { result } = renderHook(() => useQueueAddWithGate());

    await act(async () => {
      await result.current.runQueueAdd(action, messages);
    });

    expect(hoisted.blockUnlessFeature).toHaveBeenCalledWith('queue_history_sync');
    expect(action).not.toHaveBeenCalled();
    expect(hoisted.showToast).not.toHaveBeenCalled();
  });

  it('when blockUnlessFeature returns false and the action resolves, the success toast runs', async () => {
    hoisted.blockUnlessFeature.mockReturnValue(false);
    const action = vi.fn(() => Promise.resolve({ id: 1 }));
    const { result } = renderHook(() => useQueueAddWithGate());

    await act(async () => {
      await result.current.runQueueAdd(action, messages);
    });

    expect(hoisted.blockUnlessFeature).toHaveBeenCalledWith('queue_history_sync');
    expect(action).toHaveBeenCalledTimes(1);
    expect(hoisted.showToast).toHaveBeenCalledTimes(1);
    expect(hoisted.showToast).toHaveBeenCalledWith(messages.success, 'success');
  });

  it('when blockUnlessFeature returns false and the action rejects with a non-membership error, the error toast runs', async () => {
    hoisted.blockUnlessFeature.mockReturnValue(false);
    hoisted.tryHandleMembershipGateError.mockReturnValue(false);
    const action = vi.fn(() => Promise.reject(new Error('queue add failed')));
    const { result } = renderHook(() => useQueueAddWithGate());

    await act(async () => {
      await result.current.runQueueAdd(action, messages);
    });

    expect(hoisted.blockUnlessFeature).toHaveBeenCalledWith('queue_history_sync');
    expect(action).toHaveBeenCalledTimes(1);
    expect(hoisted.tryHandleMembershipGateError).toHaveReturnedWith(false);
    expect(hoisted.showToast).toHaveBeenCalledTimes(1);
    expect(hoisted.showToast).toHaveBeenCalledWith(messages.error, 'error');
  });
});

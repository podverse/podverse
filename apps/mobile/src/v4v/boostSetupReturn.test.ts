import { beforeEach, describe, expect, it, vi } from 'vitest';

import { runBoostSetupReturn, setBoostSetupReturn } from './boostSetupReturn';

describe('boost setup return', () => {
  beforeEach(() => {
    setBoostSetupReturn(null);
  });

  it('calls a stored handler once and then goes back', () => {
    const handler = vi.fn();
    const goBack = vi.fn();
    setBoostSetupReturn(handler);

    runBoostSetupReturn(goBack);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(goBack).not.toHaveBeenCalled();

    runBoostSetupReturn(goBack);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(goBack).toHaveBeenCalledTimes(1);
  });

  it('goes back when no handler is stored', () => {
    const goBack = vi.fn();

    runBoostSetupReturn(goBack);

    expect(goBack).toHaveBeenCalledTimes(1);
  });
});

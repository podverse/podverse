import { describe, expect, it } from 'vitest';

import { mobileBoostFailureCopy } from './mobileBoostFailureCopy';

describe('mobileBoostFailureCopy', () => {
  it('maps a canceled invoice request', () => {
    const canceled = new Error('timeout');
    Object.defineProperty(canceled, 'code', { value: 'ERR_CANCELED' });
    expect(mobileBoostFailureCopy(canceled)).toEqual({ kind: 'invoice_timeout' });
    expect(mobileBoostFailureCopy(new Error('canceled'))).toEqual({ kind: 'invoice_timeout' });
    expect(mobileBoostFailureCopy(new Error('Request aborted'))).toEqual({
      kind: 'invoice_timeout',
    });
  });

  it('shows another error message', () => {
    expect(mobileBoostFailureCopy(new Error('invoice expired'))).toEqual({
      kind: 'provider_message',
      message: 'invoice expired',
    });
    expect(mobileBoostFailureCopy(new Error('  route not found  '))).toEqual({
      kind: 'provider_message',
      message: 'route not found',
    });
  });

  it('uses the generic failure when there is no message', () => {
    expect(mobileBoostFailureCopy(new Error('   '))).toEqual({ kind: 'failed' });
    expect(mobileBoostFailureCopy(null)).toEqual({ kind: 'failed' });
    expect(mobileBoostFailureCopy({ code: 'ERR_UNKNOWN' })).toEqual({ kind: 'failed' });
  });
});

import { describe, expect, it } from 'vitest';

import { LOCAL_STORAGE } from '../../constants/localStorage';
import { clearStoredNwcBrowserSecrets } from './clearStoredNwcBrowserSecrets';

describe('clearStoredNwcBrowserSecrets', () => {
  it('deletes the three NWC keys and leaves the payment-method preference', () => {
    const removed: string[] = [];
    clearStoredNwcBrowserSecrets({
      removeItem: (key) => {
        removed.push(key);
      },
    });
    expect(removed).toHaveLength(3);
    expect(new Set(removed).size).toBe(3);
    for (const key of Object.values(LOCAL_STORAGE)) {
      expect(removed).not.toContain(key);
    }
  });

  it('does not throw when storage refuses the delete', () => {
    expect(() =>
      clearStoredNwcBrowserSecrets({
        removeItem: () => {
          throw new Error('storage blocked');
        },
      })
    ).not.toThrow();
  });
});

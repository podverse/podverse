import { getParsedLocalSettings, handleLocalSettingsUpdate } from '../localSettings/localSettings';

/**
 * The website toast and the expired banner share one dismissal string (`metd`).
 * Writing it notifies both, so dismissing either hides the other on the same page.
 */
const listeners = new Set<() => void>();

export function readMembershipExpiryDismissal(): string | null {
  const metd = getParsedLocalSettings().metd;
  return typeof metd === 'string' ? metd : null;
}

export function writeMembershipExpiryDismissal(stored: string): void {
  const settings = getParsedLocalSettings();
  handleLocalSettingsUpdate({
    ...settings,
    metd: stored,
  });
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeMembershipExpiryDismissal(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

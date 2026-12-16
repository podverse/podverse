import { eq } from 'drizzle-orm';

import { getDb, initializeDatabase, schema } from '../data/db';

/**
 * Set while an existing-account sign-in still has to offer this phone's library.
 * The flag is in memory so a prompt that follows sign-in can wait. The stored value is what a
 * later launch reads, including when the app was opened already signed in.
 *
 * The flag is set before the password request, so a second-factor return still has the offer
 * when the session starts.
 */
const SIGN_IN_OFFER_KEY = 'subscriptions.sign_in_offer';

let blocking = false;
const listeners = new Set<() => void>();

function setBlocking(next: boolean): void {
  if (blocking === next) {
    return;
  }
  blocking = next;
  for (const listener of listeners) {
    listener();
  }
}

export function isSignInOfferBlocking(): boolean {
  return blocking;
}

export function subscribeSignInOfferBlock(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function writeSignInOfferHold(): Promise<void> {
  setBlocking(true);
  await initializeDatabase();
  const updatedAt = Date.now();
  await getDb()
    .insert(schema.kvMeta)
    .values({ key: SIGN_IN_OFFER_KEY, updatedAt, value: '1' })
    .onConflictDoUpdate({
      target: schema.kvMeta.key,
      set: { updatedAt, value: '1' },
    });
}

export async function clearSignInOfferHold(): Promise<void> {
  setBlocking(false);
  await initializeDatabase();
  await getDb().delete(schema.kvMeta).where(eq(schema.kvMeta.key, SIGN_IN_OFFER_KEY));
}

export async function hasPendingSignInOffer(): Promise<boolean> {
  await initializeDatabase();
  const rows = await getDb()
    .select({ value: schema.kvMeta.value })
    .from(schema.kvMeta)
    .where(eq(schema.kvMeta.key, SIGN_IN_OFFER_KEY))
    .limit(1);
  return rows[0]?.value === '1';
}

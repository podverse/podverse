import type { BoostRailKey } from './boostRails.js';

/**
 * Boost payment methods: how this listener pays on one rail. The feed picks the rail; the
 * listener picks the method.
 */

export const BOOST_SURFACES = ['web', 'mobile'] as const;
export type BoostSurface = (typeof BOOST_SURFACES)[number];

/** Lightning: pays a BOLT11 invoice, sends a keysend. A later rail adds its own members. */
export const BOOST_PAYMENT_CAPABILITIES = ['invoice', 'keysend'] as const;
export type BoostPaymentCapability = (typeof BOOST_PAYMENT_CAPABILITIES)[number];

export const BOOST_PAYMENT_METHOD_KEYS = ['webln', 'nwc'] as const;
export type BoostPaymentMethodKey = (typeof BOOST_PAYMENT_METHOD_KEYS)[number];

export type BoostPaymentMethodDescriptor<K extends string = BoostPaymentMethodKey> = {
  key: K;
  rail: BoostRailKey;
  /** Full catalog key, resolved with a root translator. */
  labelKey: string;
  surfaces: readonly BoostSurface[];
  /** The most this method can offer. A connection may offer less (`connected.capabilities`). */
  capabilities: readonly BoostPaymentCapability[];
};

/**
 * Every payment method, in the order a form lists them. WebLN runs only in a browser. The website
 * lists WebLN and does not store an NWC secret. The phone lists NWC, kept in the device keychain.
 */
export const BOOST_PAYMENT_METHODS: readonly BoostPaymentMethodDescriptor[] = [
  {
    key: 'webln',
    rail: 'lightning',
    labelKey: 'value.payment_methods.webln.label',
    surfaces: ['web'],
    capabilities: ['invoice', 'keysend'],
  },
  {
    key: 'nwc',
    rail: 'lightning',
    labelKey: 'value.payment_methods.nwc.label',
    surfaces: ['mobile'],
    capabilities: ['invoice', 'keysend'],
  },
];

export const isBoostPaymentMethodKey = (value: string): value is BoostPaymentMethodKey =>
  BOOST_PAYMENT_METHOD_KEYS.some((key) => key === value);

export const getBoostPaymentMethod = (key: string): BoostPaymentMethodDescriptor | null =>
  BOOST_PAYMENT_METHODS.find((method) => method.key === key) ?? null;

/** Methods for `rail` that run on `surface`, in list order. */
export const filterBoostPaymentMethods = <K extends string>(
  methods: readonly BoostPaymentMethodDescriptor<K>[],
  rail: string,
  surface: BoostSurface
): BoostPaymentMethodDescriptor<K>[] =>
  methods.filter((method) => method.rail === rail && method.surfaces.includes(surface));

/** `filterBoostPaymentMethods(BOOST_PAYMENT_METHODS, rail, surface)`. */
export const boostPaymentMethodsForRail = (
  rail: string,
  surface: BoostSurface
): BoostPaymentMethodDescriptor[] =>
  filterBoostPaymentMethods(BOOST_PAYMENT_METHODS, rail, surface);

export type BoostPaymentReconnectReason =
  /** The wallet removed or refused this connection (NWC UNAUTHORIZED, extension revoked). */
  | 'revoked'
  /** The connection or login reached its expiry. */
  | 'expired'
  /** The wallet budget for this connection is spent (NWC QUOTA_EXCEEDED). */
  | 'budget_exhausted'
  /** The listener declined, or the wallet is locked (WebLN enable rejected). */
  | 'permission_denied'
  /** The device could not read what this method stored. */
  | 'credential_unreadable';

export type BoostPaymentMethodErrorCode = 'unreachable' | 'timed_out' | 'unknown';

/** Whole units: `unit: 'sat'` for lightning, with msat floored by the adapter. */
export type BoostPaymentBalance = { amount: number; unit: string };

/**
 * A payment method's connection state on this device.
 *
 * - `checking`: the adapter has not finished reading what this device stored. Not a decided value.
 * - `unavailable_here`: listed for this surface, but this runtime cannot set it up at all. No
 *   action.
 * - `not_set_up`: nothing stored for this method. Setup can start.
 * - `connecting`: a connect is in flight.
 * - `connected`: ready to pay. `capabilities` is what this connection offers, which may be fewer
 *   than the descriptor's; `balance`, `address` (a Lightning Address), and `publicKey` may be null.
 * - `needs_reconnect`: was set up; the listener must act in the wallet or set up again. `reason`
 *   says why.
 * - `error`: the adapter could not learn the state (relay or wallet unreachable, timed out).
 *
 * No state carries a connection secret or connection string; `displayName`, `address`, and
 * `publicKey` are display-safe values only.
 */
export type BoostPaymentMethodState =
  | { status: 'checking' }
  | { status: 'unavailable_here' }
  | { status: 'not_set_up' }
  | { status: 'connecting' }
  | {
      status: 'connected';
      displayName: string | null;
      capabilities: readonly BoostPaymentCapability[];
      balance: BoostPaymentBalance | null;
      address: string | null;
      publicKey: string | null;
    }
  | { status: 'needs_reconnect'; reason: BoostPaymentReconnectReason }
  | { status: 'error'; code: BoostPaymentMethodErrorCode };

export const BOOST_PAYMENT_STATE_CHECKING: BoostPaymentMethodState = Object.freeze({
  status: 'checking',
});
export const BOOST_PAYMENT_STATE_UNAVAILABLE_HERE: BoostPaymentMethodState = Object.freeze({
  status: 'unavailable_here',
});
export const BOOST_PAYMENT_STATE_NOT_SET_UP: BoostPaymentMethodState = Object.freeze({
  status: 'not_set_up',
});
export const BOOST_PAYMENT_STATE_CONNECTING: BoostPaymentMethodState = Object.freeze({
  status: 'connecting',
});

export type BoostPaymentConnectFailureReason =
  /** The listener declined or closed the wallet. */
  | 'cancelled'
  /** The wallet never answered in time. */
  | 'timed_out'
  /** The returned or pasted connection did not parse. */
  | 'invalid'
  /** Nothing on this device can complete the connect (no extension, no wallet app). */
  | 'unavailable'
  | 'failed';

export type BoostPaymentConnectResult =
  | { outcome: 'connected' }
  | { outcome: 'not_connected'; reason: BoostPaymentConnectFailureReason }
  | { outcome: 'in_flight' };

/**
 * One payment method on one app. Each rail pays through its own send function that takes that
 * rail's provider, so nothing here branches on the rail to pay. Method-specific connect paths are
 * extra members on that adapter's own type; forms and chip rows use only these members.
 * Service-specific behavior (reconnect, budgets, revoked connections, expired logins) stays inside
 * the adapter and is reported through `needs_reconnect`.
 */
export type BoostPaymentMethodAdapter<TProvider, K extends string = BoostPaymentMethodKey> = {
  readonly descriptor: BoostPaymentMethodDescriptor<K>;
  /**
   * Synchronous. Returns the same object until the state changes, so `useSyncExternalStore` can
   * read it directly; a new object for an unchanged state loops React.
   */
  getState: () => BoostPaymentMethodState;
  /** Calls `listener` after every state change. Returns an unsubscribe function. */
  subscribe: (listener: () => void) => () => void;
  /**
   * Starts the method's one primary connect action (WebLN `enable`; the NWC wallet link). The
   * state is `connecting` while in flight, and a second call meanwhile resolves
   * `{ outcome: 'in_flight' }` and does nothing else. Never rejects: a thrown error resolves
   * `{ outcome: 'not_connected', reason: 'failed' }`.
   */
  connect: () => Promise<BoostPaymentConnectResult>;
  /**
   * Removes everything this method stored on this device and moves the state to `not_set_up`.
   * Safe in any state. Never rejects.
   */
  disconnect: () => Promise<void>;
  /**
   * Resolves the rail's payment provider when the method can pay right now, after any
   * just-in-time step it needs (for example WebLN `enable`). Resolves null otherwise and does not
   * throw for "not connected"; it may move the state to `needs_reconnect` when it learns the
   * connection was revoked. The provider fails each payment the way the rail's provider type does.
   */
  getPaymentProvider: () => Promise<TProvider | null>;
  /**
   * Re-reads display fields such as balance after a payment. Optional: a method that has
   * nothing extra to read omits it.
   */
  refresh?: () => Promise<void>;
};

export type BoostPaymentMethodStateStore = {
  getState: () => BoostPaymentMethodState;
  subscribe: (listener: () => void) => () => void;
  /** Does not notify when `next` is the current state's reference. */
  setState: (next: BoostPaymentMethodState) => void;
};

/**
 * A framework-free state holder for adapters. Listeners run in subscription order over a copy of
 * the list, so a listener that unsubscribes during notification does not skip the next one.
 */
export const createBoostPaymentMethodStateStore = (
  initial: BoostPaymentMethodState
): BoostPaymentMethodStateStore => {
  let state = initial;
  let listeners: { listener: () => void }[] = [];
  return {
    getState: () => state,
    subscribe: (listener) => {
      const entry = { listener };
      listeners = [...listeners, entry];
      return () => {
        listeners = listeners.filter((existing) => existing !== entry);
      };
    },
    setState: (next) => {
      if (next === state) {
        return;
      }
      state = next;
      for (const entry of listeners) {
        entry.listener();
      }
    },
  };
};

export type BoostPaymentMethodTone =
  'connected' | 'not_connected' | 'reconnect' | 'pending' | 'unavailable';
export type BoostPaymentMethodAction = 'set_up' | 'reconnect' | null;
export type BoostPaymentMethodDisplay = {
  tone: BoostPaymentMethodTone;
  action: BoostPaymentMethodAction;
  /** Excludes the local skip-payment switch; the form adds that itself. */
  canPay: boolean;
};

/**
 * What a form shows for a state. `pending` is a spinner, not a status label. `error` reads as
 * "Not connected" with Set up; the setup surface shows the error detail and its retry.
 */
export const boostPaymentMethodDisplay = (
  state: BoostPaymentMethodState
): BoostPaymentMethodDisplay => {
  switch (state.status) {
    case 'checking':
    case 'connecting':
      return { tone: 'pending', action: null, canPay: false };
    case 'unavailable_here':
      return { tone: 'unavailable', action: null, canPay: false };
    case 'not_set_up':
    case 'error':
      return { tone: 'not_connected', action: 'set_up', canPay: false };
    case 'needs_reconnect':
      return { tone: 'reconnect', action: 'reconnect', canPay: false };
    case 'connected':
      return { tone: 'connected', action: null, canPay: true };
  }
};

/** True when a connected wallet cannot keysend and a recipient is a node (`node` type). */
export const lightningKeysendWarningApplies = (input: {
  state: BoostPaymentMethodState;
  recipientTypes: readonly string[];
}): boolean =>
  input.state.status === 'connected' &&
  !input.state.capabilities.includes('keysend') &&
  input.recipientTypes.includes('node');

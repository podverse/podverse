/**
 * Connects a Nostr Wallet Connect (NIP-47) wallet without the connection secret leaving this
 * device. The app generates its own key pair, hands the wallet only the public key, and accepts
 * the wallet's info event (kind 13194) only when it is signed by the wallet key, `p`-tagged to
 * the app key, and timestamped within the attempt. The first accepted wallet stays open briefly;
 * a second wallet key in that window refuses the attempt. A callback URL is never proof of
 * approval: it can only make the app wait, then time out.
 *
 * The approval link and the Alby Hub link do not request a spending limit. Any limit is the
 * wallet's.
 *
 * A saved connection names the account that stored it. Paying, refreshing, and asking the wallet
 * for info require that same account. A missing or different account clears the connection.
 *
 * App config, `Linking`, and `window` stay outside this module: the app passes storage, the URL
 * opener, the relay, and the return URL in. No state, result, or failure carries the secret, the
 * connection string, or the app private key.
 */
import { Nip47UnsupportedEncryptionError, Nip47WalletError, NWCClient } from '@getalby/sdk/nwc';
import { SimplePool } from 'nostr-tools/pool';
import { getPublicKey, verifyEvent as verifyNostrEvent } from 'nostr-tools/pure';

import type {
  BoostPaymentBalance,
  BoostPaymentCapability,
  BoostPaymentConnectResult,
  BoostPaymentMethodAdapter,
  BoostPaymentMethodState,
  BoostPaymentReconnectReason,
} from '@podverse/v4v-helpers';
import {
  BOOST_PAYMENT_STATE_CHECKING,
  BOOST_PAYMENT_STATE_CONNECTING,
  BOOST_PAYMENT_STATE_NOT_SET_UP,
  createBoostPaymentMethodStateStore,
  getBoostPaymentMethod,
} from '@podverse/v4v-helpers';

import type { BoostPaymentProvider } from './boostPaymentProvider.js';
import type { NwcConnectionFields } from './nwcConnectionString.js';
import {
  NWC_DEFAULT_RELAY_URL,
  parseNwcConnectionString,
  parseNwcRelayOverride,
} from './nwcConnectionString.js';
import { preferredNwcEncryption } from './nwcEncryption.js';
import { createNwcPaymentProvider } from './nwcPaymentProvider.js';

/** A person approving on a phone needs far longer than the SDK's 10 second info wait. */
export const NWC_APPROVAL_TIMEOUT_MS = 10 * 60 * 1000;

/** Wallet clocks may run this far behind the phone. Older events are refused. */
export const NWC_APPROVAL_CLOCK_SKEW_MS = 60_000;

/** Events further ahead of this device than this are refused. */
export const NWC_APPROVAL_FUTURE_LIMIT_MS = 10 * 60 * 1000;

/**
 * How long the first accepted wallet stays open. A different wallet key in this window refuses
 * the attempt.
 */
export const NWC_APPROVAL_CONFLICT_WINDOW_MS = 3000;

const NWC_EVENT_RELAY_CAP = 3;

const NWC_INFO_EVENT_KIND = 13194;
const NWC_KEY_BYTES = 32;
const NWC_REQUEST_METHODS = ['pay_invoice', 'pay_keysend', 'get_balance', 'get_info'] as const;
const NWA_SCHEME = 'nostr+walletauth://';

/** Other Alby hosts redirect `/apps/new` to a marketing page and drop the path. */
const ALBY_HUB_NEW_APP_URL = 'https://my.albyhub.com/apps/new';
const RETURN_TO_STATE_PARAM = 'nwc_state';
const LUD16_MAX_LENGTH = 320;
const ALIAS_MAX_LENGTH = 128;
const HEX_64_PATTERN = /^[0-9a-fA-F]{64}$/;

export type NwcConnectFailure =
  'invalid' | 'timed_out' | 'unavailable' | 'failed' | 'encryption_unsupported' | 'conflict';

export type NwcStoredConnection = NwcConnectionFields & {
  /** Account `id_text` that saved this connection. */
  accountIdText?: string;
};

/** Fixed trace code when a stored wallet belongs to a different account. No account id, no secret. */
export const NWC_WALLET_OWNER_MISMATCH_TRACE = 'nwc_wallet_owner_mismatch';

export type NwcSignInRequiredResult = { readonly outcome: 'sign_in_required' };

export const NWC_SIGN_IN_REQUIRED_RESULT: NwcSignInRequiredResult = Object.freeze({
  outcome: 'sign_in_required',
});

export type NwcConnectResult = BoostPaymentConnectResult | NwcSignInRequiredResult;

/** The approval in progress. `appSecret` stays on this device; only `appPubkey` is shared. */
export type NwcPendingRecord = {
  appSecret: string;
  appPubkey: string;
  state: string;
  relayUrls: string[];
  /** Epoch milliseconds when the attempt started. Approval freshness is measured from this time. */
  startedAtMs: number;
  /** Account `id_text` that started this approval. */
  accountIdText?: string;
};

/** What the method shows without reading the secret. */
export type NwcDisplayRecord = {
  balanceSats: number | null;
  address: string | null;
  capabilities: BoostPaymentCapability[];
};

/** `credential_unreadable` means storage threw. It is not a signed-out or absent connection. */
export type NwcConnectionReadResult =
  | { status: 'absent' }
  | { status: 'saved'; connection: NwcStoredConnection }
  | { status: 'credential_unreadable' };

/** The phone's Secure Store and the website's `localStorage` stores both have this shape. */
export type NwcControllerStore = {
  readConnection: () => Promise<NwcConnectionReadResult>;
  writeConnection: (connection: NwcStoredConnection) => Promise<void>;
  readPending: () => Promise<NwcPendingRecord | null>;
  writePending: (pending: NwcPendingRecord) => Promise<void>;
  deletePending: () => Promise<void>;
  readDisplay: () => Promise<NwcDisplayRecord | null>;
  writeDisplay: (display: NwcDisplayRecord) => Promise<void>;
  clear: () => Promise<void>;
};

export type NwcNostrEvent = {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
};

export type NwcClock = {
  now: () => number;
  /** Returns a function that cancels the timer. */
  setTimer: (callback: () => void, delayMs: number) => () => void;
};

/**
 * Subscribes to kind 13194 events `p`-tagged to `appPubkey`. `onEvent` receives whatever the
 * relay delivered; the controller checks it. Returns a function that closes the subscription.
 */
export type NwcInfoEventSubscriber = (input: {
  relayUrls: readonly string[];
  appPubkey: string;
  onEvent: (event: unknown) => void;
}) => () => void;

export type NwcWalletInfo = { methods: readonly string[]; lud16?: string; alias?: string };

export type NwcWalletClient = {
  getInfo: () => Promise<NwcWalletInfo>;
  /** Millisatoshis. */
  getBalance: () => Promise<{ balance: number }>;
  close: () => void;
};

export type NwcWalletClientFactory = (options: {
  relayUrls: string[];
  walletPubkey: string;
  secret: string;
}) => NwcWalletClient;

export type NwcControllerDeps = {
  store: NwcControllerStore;
  /** A rejection means nothing on this device could open the link. */
  openUrl: (url: string) => Promise<unknown> | void;
  /** Shown by Alby Hub on its new-connection screen. */
  appName: string;
  /** The resolved relay override. Re-checked here; a bad value uses the default relay. */
  relayUrl: string;
  /** `nodeEnv !== 'production'`. Lets a `ws:` relay through outside production. */
  allowInsecureRelay: boolean;
  /**
   * An `http:` or `https:` page for Alby Hub to return to, or null. The phone passes null because
   * Hub drops a custom-scheme return.
   */
  returnTo: string | null;
  /**
   * The signed-in account `id_text`, or null when no account is on this device.
   * When omitted, this controller does not bind a connection to an account.
   */
  currentOwner?: () => Promise<string | null> | string | null;
  /** Called with `NWC_WALLET_OWNER_MISMATCH_TRACE` when the stored account is a different one. */
  onOwnerMismatch?: (code: typeof NWC_WALLET_OWNER_MISMATCH_TRACE) => void;
  verifyEvent?: (event: NwcNostrEvent) => boolean;
  subscribeInfoEvents?: NwcInfoEventSubscriber;
  clock?: NwcClock;
  randomBytes?: (length: number) => Uint8Array;
  createWalletClient?: NwcWalletClientFactory;
};

export type NwcController = Omit<BoostPaymentMethodAdapter<BoostPaymentProvider>, 'connect'> & {
  connect: () => Promise<NwcConnectResult>;
  /** Paste or scan. Saves the connection only after the wallet answers `get_info`. */
  connectWithUri: (uri: string) => Promise<NwcConnectResult>;
  openAlbyHub: () => Promise<NwcConnectResult>;
  /**
   * Ends the in-flight approval (listening, resuming, or preparing) without removing a saved
   * wallet connection. Deletes the pending approval, restores the prior state, and resolves
   * the pending connect as cancelled. No-op when no approval is in flight.
   */
  cancelConnect: () => Promise<void>;
  /**
   * Epoch milliseconds when the in-flight approval started, or null when no approval is waiting.
   * This is not a secret.
   */
  approvalStartedAtMs: () => number | null;
  /**
   * Listens again for an approval saved on this device, keeping its original deadline. Call it
   * when the app returns to the foreground or the page loads. It never reads a secret from a URL.
   */
  resume: () => Promise<void>;
  lastConnectFailure: () => NwcConnectFailure | null;
  /**
   * The first 8 and last 8 characters of the connected wallet's public key, or null when nothing
   * is connected. The public key is not a secret. This never returns the app secret.
   */
  connectedWalletPubkeyPreview: () => string | null;
  /**
   * Asks the saved wallet for its balance again. A second call while one is in flight waits for
   * that call. When `minAgeMs` is set and the last successful read is newer than that, this does
   * nothing. A failed read keeps the balance already on screen. No-op when nothing is connected.
   */
  refresh: (options?: { minAgeMs?: number }) => Promise<void>;
};

/**
 * The boost reconnect reason for a NIP-47 wallet error code, or null when the code does not mean
 * the listener must act in the wallet. A null code is a payment failure, not a reconnect.
 */
export function nwcReconnectReason(code: string): BoostPaymentReconnectReason | null {
  switch (code) {
    case 'UNAUTHORIZED':
    case 'NOT_FOUND':
      return 'revoked';
    case 'QUOTA_EXCEEDED':
    case 'RATE_LIMITED':
      return 'budget_exhausted';
    case 'EXPIRED':
      return 'expired';
    case 'RESTRICTED':
      return 'permission_denied';
    default:
      return null;
  }
}

const NO_CAPABILITIES: readonly BoostPaymentCapability[] = Object.freeze([]);
const INVOICE_CAPABILITIES: readonly BoostPaymentCapability[] = Object.freeze(['invoice']);
const KEYSEND_CAPABILITIES: readonly BoostPaymentCapability[] = Object.freeze(['keysend']);
const INVOICE_AND_KEYSEND_CAPABILITIES: readonly BoostPaymentCapability[] = Object.freeze([
  'invoice',
  'keysend',
]);

const NEEDS_RECONNECT_STATES: Record<BoostPaymentReconnectReason, BoostPaymentMethodState> = {
  revoked: Object.freeze({ status: 'needs_reconnect', reason: 'revoked' }),
  expired: Object.freeze({ status: 'needs_reconnect', reason: 'expired' }),
  budget_exhausted: Object.freeze({ status: 'needs_reconnect', reason: 'budget_exhausted' }),
  permission_denied: Object.freeze({ status: 'needs_reconnect', reason: 'permission_denied' }),
  credential_unreadable: Object.freeze({
    status: 'needs_reconnect',
    reason: 'credential_unreadable',
  }),
};

const ERROR_UNREACHABLE: BoostPaymentMethodState = Object.freeze({
  status: 'error',
  code: 'unreachable',
});

const IN_FLIGHT: BoostPaymentConnectResult = Object.freeze({ outcome: 'in_flight' });
const CONNECTED: BoostPaymentConnectResult = Object.freeze({ outcome: 'connected' });
const notConnected = (
  reason: 'cancelled' | 'timed_out' | 'invalid' | 'unavailable' | 'failed'
): BoostPaymentConnectResult => ({ outcome: 'not_connected', reason });

const ENCODED_REQUEST_METHODS = encodeURIComponent(NWC_REQUEST_METHODS.join(' '));

const bytesToHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

const defaultRandomBytes = (length: number): Uint8Array =>
  globalThis.crypto.getRandomValues(new Uint8Array(length));

const defaultClock: NwcClock = {
  now: () => Date.now(),
  setTimer: (callback, delayMs) => {
    const handle = setTimeout(callback, delayMs);
    return () => clearTimeout(handle);
  },
};

const subscribeNwcInfoEvents: NwcInfoEventSubscriber = ({ relayUrls, appPubkey, onEvent }) => {
  const relays = [...relayUrls];
  const pool = new SimplePool();
  const subscription = pool.subscribe(
    relays,
    { kinds: [NWC_INFO_EVENT_KIND], '#p': [appPubkey] },
    { onevent: (event) => onEvent(event) }
  );
  return () => {
    subscription.close();
    pool.close(relays);
  };
};

const createNwcWalletClient: NwcWalletClientFactory = (options) => new NWCClient(options);

const buildWalletAuthUrl = (pending: NwcPendingRecord, relayUrl: string): string =>
  `${NWA_SCHEME}${pending.appPubkey}?relay=${encodeURIComponent(relayUrl)}` +
  `&state=${pending.state}&request_methods=${ENCODED_REQUEST_METHODS}`;

/** The return page with `nwc_state` added, or null when it is not an `http:` or `https:` URL. */
const returnToWithState = (returnTo: string | null, state: string): string | null => {
  if (returnTo === null) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(returnTo);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }
  url.searchParams.set(RETURN_TO_STATE_PARAM, state);
  return url.href;
};

const buildAlbyHubUrl = (
  pending: NwcPendingRecord,
  input: { appName: string; relayUrl: string; returnTo: string | null }
): string => {
  const base =
    `${ALBY_HUB_NEW_APP_URL}?pubkey=${pending.appPubkey}` +
    `&name=${encodeURIComponent(input.appName)}` +
    `&request_methods=${ENCODED_REQUEST_METHODS}` +
    `&relay=${encodeURIComponent(input.relayUrl)}`;
  const returnTo = returnToWithState(input.returnTo, pending.state);
  return returnTo === null ? base : `${base}&return_to=${encodeURIComponent(returnTo)}`;
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

const isNostrEvent = (value: unknown): value is NwcNostrEvent =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof value.id === 'string' &&
  'pubkey' in value &&
  typeof value.pubkey === 'string' &&
  'created_at' in value &&
  typeof value.created_at === 'number' &&
  'kind' in value &&
  typeof value.kind === 'number' &&
  'tags' in value &&
  Array.isArray(value.tags) &&
  value.tags.every(isStringArray) &&
  'content' in value &&
  typeof value.content === 'string' &&
  'sig' in value &&
  typeof value.sig === 'string';

const tagsNamed = (event: NwcNostrEvent, name: string): string[][] =>
  event.tags.filter((tag) => tag[0] === name);

/**
 * True when `created_at` is not earlier than the attempt start minus clock skew, and not more
 * than ten minutes ahead of `nowMs`. `created_at` is Unix seconds.
 */
const isFreshApproval = (
  event: NwcNostrEvent,
  pending: NwcPendingRecord,
  nowMs: number
): boolean => {
  if (!Number.isSafeInteger(event.created_at)) {
    return false;
  }
  const createdAtMs = event.created_at * 1000;
  if (!Number.isSafeInteger(createdAtMs)) {
    return false;
  }
  if (createdAtMs < pending.startedAtMs - NWC_APPROVAL_CLOCK_SKEW_MS) {
    return false;
  }
  return createdAtMs <= nowMs + NWC_APPROVAL_FUTURE_LIMIT_MS;
};

/**
 * True for a signed info event `p`-tagged to this app's key whose timestamp falls in the attempt
 * window. Alby Hub publishes no `state` tag, so a missing one is accepted; a `state` tag that is
 * present must match the one this app generated.
 */
const isApprovalEvent = (
  value: unknown,
  pending: NwcPendingRecord,
  nowMs: number,
  verifyEvent: (event: NwcNostrEvent) => boolean
): value is NwcNostrEvent => {
  if (!isNostrEvent(value)) {
    return false;
  }
  let verified: boolean;
  try {
    verified = verifyEvent(value);
  } catch {
    verified = false;
  }
  if (!verified || value.kind !== NWC_INFO_EVENT_KIND || !HEX_64_PATTERN.test(value.pubkey)) {
    return false;
  }
  if (!isFreshApproval(value, pending, nowMs)) {
    return false;
  }
  const appPubkey = pending.appPubkey.toLowerCase();
  if (!tagsNamed(value, 'p').some((tag) => tag[1]?.toLowerCase() === appPubkey)) {
    return false;
  }
  return tagsNamed(value, 'state').every((tag) => tag[1] === pending.state);
};

const isDefaultRelay = (raw: string): boolean => {
  try {
    return new URL(raw).href === NWC_DEFAULT_RELAY_URL;
  } catch {
    return false;
  }
};

/**
 * Up to three distinct `relay` tags that pass the connection-string relay rules (`wss:`, and
 * `ws:` only when insecure relays are allowed). Null when none do, so the caller keeps the relay
 * it listened on.
 */
const relaysFromEvent = (
  event: NwcNostrEvent,
  options: { allowInsecureRelay: boolean }
): string[] | null => {
  const relays: string[] = [];
  for (const tag of tagsNamed(event, 'relay')) {
    if (relays.length >= NWC_EVENT_RELAY_CAP) {
      break;
    }
    const raw = tag[1]?.trim() ?? '';
    const resolved = parseNwcRelayOverride(raw, options);
    const accepted = resolved !== NWC_DEFAULT_RELAY_URL || isDefaultRelay(raw);
    if (accepted && !relays.includes(resolved)) {
      relays.push(resolved);
    }
  }
  return relays.length > 0 ? relays : null;
};

const stableCapabilities = (
  capabilities: readonly BoostPaymentCapability[]
): readonly BoostPaymentCapability[] => {
  const invoice = capabilities.includes('invoice');
  const keysend = capabilities.includes('keysend');
  if (invoice && keysend) {
    return INVOICE_AND_KEYSEND_CAPABILITIES;
  }
  if (invoice) {
    return INVOICE_CAPABILITIES;
  }
  return keysend ? KEYSEND_CAPABILITIES : NO_CAPABILITIES;
};

const capabilitiesFromInfo = (info: NwcWalletInfo): readonly BoostPaymentCapability[] => {
  const methods: unknown = info.methods;
  if (!isStringArray(methods)) {
    return NO_CAPABILITIES;
  }
  const capabilities: BoostPaymentCapability[] = [];
  if (methods.includes('pay_invoice')) {
    capabilities.push('invoice');
  }
  if (methods.includes('pay_keysend')) {
    capabilities.push('keysend');
  }
  return stableCapabilities(capabilities);
};

const lud16FromInfo = (info: NwcWalletInfo): string | null => {
  const lud16: unknown = info.lud16;
  if (typeof lud16 !== 'string') {
    return null;
  }
  const trimmed = lud16.trim();
  return trimmed !== '' && trimmed.length <= LUD16_MAX_LENGTH && !/\s/.test(trimmed)
    ? trimmed
    : null;
};

const aliasFromInfo = (info: NwcWalletInfo): string | null => {
  const alias: unknown = info.alias;
  if (typeof alias !== 'string') {
    return null;
  }
  const trimmed = alias.trim();
  return trimmed !== '' && trimmed.length <= ALIAS_MAX_LENGTH ? trimmed : null;
};

/** Drops display text that contains the connection secret. The public key is not checked here. */
const textWithoutSecret = (value: string | null, secret: string): string | null => {
  if (value === null) {
    return null;
  }
  const secretLower = secret.toLowerCase();
  if (secretLower !== '' && value.toLowerCase().includes(secretLower)) {
    return null;
  }
  return value;
};

/** First 8 and last 8 hex characters, with the middle omitted. Null when `pubkey` is not 64 hex. */
const walletPubkeyPreview = (pubkey: string): string | null => {
  if (!HEX_64_PATTERN.test(pubkey)) {
    return null;
  }
  const normalized = pubkey.toLowerCase();
  return `${normalized.slice(0, 8)}…${normalized.slice(-8)}`;
};

/** Whole sats, or null when the wallet does not report a balance or the call fails. */
const readBalanceSats = async (
  client: NwcWalletClient,
  info: NwcWalletInfo
): Promise<number | null> => {
  const methods: unknown = info.methods;
  if (!isStringArray(methods) || !methods.includes('get_balance')) {
    return null;
  }
  try {
    const { balance } = await client.getBalance();
    if (typeof balance !== 'number' || !Number.isFinite(balance) || balance < 0) {
      return null;
    }
    const sats = Math.floor(balance / 1000);
    return Number.isSafeInteger(sats) ? sats : null;
  } catch {
    return null;
  }
};

const closeQuietly = (client: NwcWalletClient | null): void => {
  if (client === null) {
    return;
  }
  try {
    client.close();
  } catch {
    // The relay pool may already be closed.
  }
};

type WalletRead =
  | {
      kind: 'ready';
      capabilities: readonly BoostPaymentCapability[];
      balanceSats: number | null;
      lud16: string | null;
      alias: string | null;
    }
  | { kind: 'no_pay_method' }
  | { kind: 'encryption_unsupported' }
  | { kind: 'failed'; error: unknown };

const connectedState = (
  display: NwcDisplayRecord,
  address: string | null,
  alias: string | null,
  secret: string
): BoostPaymentMethodState => {
  const balance: BoostPaymentBalance | null =
    display.balanceSats === null ? null : { amount: display.balanceSats, unit: 'sat' };
  return {
    status: 'connected',
    displayName: textWithoutSecret(alias, secret),
    capabilities: stableCapabilities(display.capabilities),
    balance,
    address: textWithoutSecret(address, secret),
    publicKey: null,
  };
};

const sameBalance = (
  current: BoostPaymentBalance | null,
  next: BoostPaymentBalance | null
): boolean => {
  if (current === null || next === null) {
    return current === next;
  }
  return current.amount === next.amount && current.unit === next.unit;
};

const statesMatch = (current: BoostPaymentMethodState, next: BoostPaymentMethodState): boolean => {
  if (current === next) {
    return true;
  }
  if (current.status === 'connected' && next.status === 'connected') {
    return (
      current.displayName === next.displayName &&
      current.address === next.address &&
      current.publicKey === next.publicKey &&
      current.capabilities === next.capabilities &&
      sameBalance(current.balance, next.balance)
    );
  }
  if (current.status === 'needs_reconnect' && next.status === 'needs_reconnect') {
    return current.reason === next.reason;
  }
  if (current.status === 'error' && next.status === 'error') {
    return current.code === next.code;
  }
  return false;
};

type AttemptPhase = 'listening' | 'confirming' | 'completing' | 'closing' | 'settled';

type ApprovalAttempt = {
  operation: symbol;
  pending: NwcPendingRecord;
  /** Account that started this attempt. Null when this controller is not bound to an account. */
  accountIdText: string | null;
  /** The state to return to when this attempt fails and a saved connection is still in memory. */
  priorState: BoostPaymentMethodState;
  phase: AttemptPhase;
  /** The first accepted info event. A later event with another wallet key refuses the attempt. */
  acceptedEvent: NwcNostrEvent | null;
  /** Epoch milliseconds when the conflict window ends. Null until the first accepted event. */
  confirmUntilMs: number | null;
  unsubscribe: (() => void) | null;
  cancelTimer: (() => void) | null;
  cancelConflictTimer: (() => void) | null;
  resolve: (result: NwcConnectResult) => void;
  result: Promise<NwcConnectResult>;
};

export function createNwcController(deps: NwcControllerDeps): NwcController {
  const descriptor = getBoostPaymentMethod('nwc');
  if (descriptor === null || descriptor.key !== 'nwc') {
    throw new Error('NWC payment method is missing from the registry.');
  }

  const verifyEvent = deps.verifyEvent ?? verifyNostrEvent;
  const subscribeInfoEvents = deps.subscribeInfoEvents ?? subscribeNwcInfoEvents;
  const clock = deps.clock ?? defaultClock;
  const randomBytes = deps.randomBytes ?? defaultRandomBytes;
  const createWalletClient = deps.createWalletClient ?? createNwcWalletClient;
  const relayOptions = { allowInsecureRelay: deps.allowInsecureRelay };
  const approvalRelayUrl = parseNwcRelayOverride(deps.relayUrl, relayOptions);

  const store = createBoostPaymentMethodStateStore(BOOST_PAYMENT_STATE_CHECKING);
  /** The only in-memory copy of the secret. `disconnect` drops it. */
  let connection: NwcStoredConnection | null = null;
  let lastFailure: NwcConnectFailure | null = null;
  /** The connect, paste, or resumed approval in flight. A second one resolves `in_flight`. */
  let operation: symbol | null = null;
  let attempt: ApprovalAttempt | null = null;
  /** Bumped when a later action makes an in-flight refresh or load result stale. */
  let generation = 0;
  let loadPromise: Promise<void> | null = null;
  let didScheduleLoad = false;
  /** Epoch ms of the last wallet read that reached `connected`. Null before that. */
  let lastReadyReadAtMs: number | null = null;
  /** Approval start while its pending record is being written, before `attempt` exists. */
  let pendingStart: {
    owner: symbol;
    startedAtMs: number;
    priorState: BoostPaymentMethodState;
  } | null = null;
  /** Approval start between taking the operation and recording the pending record. */
  let approvalStartOwner: symbol | null = null;
  /** The Alby Hub action while it reads the current account, before `startApproval` runs. */
  let approvalPreflight: symbol | null = null;
  /** The wallet read in flight for one saved connection and generation. */
  let walletRead: {
    connection: NwcStoredConnection;
    generation: number;
    promise: Promise<void>;
  } | null = null;
  /**
   * Store calls run one at a time, in the order they were asked for. A call starts after the
   * previous one has finished or failed. A task calls the store directly; queueing from inside a
   * task would wait on itself.
   */
  let storeQueue: Promise<void> = Promise.resolve();
  let storeQueueDepth = 0;

  const enqueueStore = <T>(task: () => Promise<T>): Promise<T> => {
    storeQueueDepth += 1;
    const run = storeQueue.then(task, task);
    storeQueue = run.then(
      () => {
        storeQueueDepth -= 1;
      },
      () => {
        storeQueueDepth -= 1;
      }
    );
    return run;
  };

  const writeState = (next: BoostPaymentMethodState): void => {
    if (!statesMatch(store.getState(), next)) {
      store.setState(next);
    }
  };

  const idleStateAfterFailure = (priorState: BoostPaymentMethodState): BoostPaymentMethodState =>
    connection !== null ? priorState : BOOST_PAYMENT_STATE_NOT_SET_UP;

  const deletePendingQuietly = async (): Promise<void> => {
    try {
      await enqueueStore(() => deps.store.deletePending());
    } catch {
      // A stale pending record expires on the next resume.
    }
  };

  type BoundOwner = { kind: 'unbound' } | { kind: 'owner'; accountIdText: string | null };

  /** A thrown owner read is treated as no account, so the wallet is not used. */
  const readBoundOwner = async (): Promise<BoundOwner> => {
    if (deps.currentOwner === undefined) {
      return { kind: 'unbound' };
    }
    try {
      const value = await deps.currentOwner();
      if (typeof value !== 'string' || value.length === 0) {
        return { kind: 'owner', accountIdText: null };
      }
      return { kind: 'owner', accountIdText: value };
    } catch {
      return { kind: 'owner', accountIdText: null };
    }
  };

  /** `null` is an unbound controller. `'refused'` means a bound controller has no account. */
  const accountForNewSave = async (): Promise<string | null | 'refused'> => {
    const bound = await readBoundOwner();
    if (bound.kind === 'unbound') {
      return null;
    }
    if (bound.accountIdText === null) {
      return 'refused';
    }
    return bound.accountIdText;
  };

  const withAccount = (
    fields: NwcConnectionFields,
    accountIdText: string | null
  ): NwcStoredConnection => (accountIdText === null ? fields : { ...fields, accountIdText });

  const ownerStillMatches = async (startedFor: string | null): Promise<boolean> => {
    const bound = await readBoundOwner();
    if (bound.kind === 'unbound') {
      return startedFor === null;
    }
    return bound.accountIdText !== null && bound.accountIdText === startedFor;
  };

  /**
   * Drops the in-memory wallet, then the store. `traceMismatch` is only for a stored account
   * id that is not the current one.
   */
  const dropMismatchedWallet = async (traceMismatch: boolean): Promise<void> => {
    generation += 1;
    connection = null;
    writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
    if (traceMismatch) {
      try {
        deps.onOwnerMismatch?.(NWC_WALLET_OWNER_MISMATCH_TRACE);
      } catch {
        // The trace is diagnostic. The wallet is still cleared.
      }
    }
    try {
      await enqueueStore(() => deps.store.clear());
    } catch {
      // The next owner check clears again.
    }
  };

  /** True when this record may be used. A refusal clears memory and the store. */
  const releaseStoredWallet = async (record: NwcStoredConnection): Promise<boolean> => {
    const bound = await readBoundOwner();
    if (bound.kind === 'unbound') {
      return true;
    }
    const storedOwner = record.accountIdText;
    const hasOwner = typeof storedOwner === 'string' && storedOwner.length > 0;
    if (bound.accountIdText !== null && hasOwner && storedOwner === bound.accountIdText) {
      return true;
    }
    const trace = bound.accountIdText !== null && hasOwner && storedOwner !== bound.accountIdText;
    await dropMismatchedWallet(trace);
    return false;
  };

  /**
   * Null when this attempt may still talk to the wallet. Otherwise the result to return,
   * after a stored wallet that no longer matches has been cleared.
   */
  const stopForMovedOwner = async (startedFor: string | null): Promise<NwcConnectResult | null> => {
    if (await ownerStillMatches(startedFor)) {
      return null;
    }
    const bound = await readBoundOwner();
    const currentId = bound.kind === 'owner' ? bound.accountIdText : null;
    const storedId = connection?.accountIdText;
    const trace =
      currentId !== null &&
      typeof storedId === 'string' &&
      storedId.length > 0 &&
      storedId !== currentId;
    if (connection !== null) {
      await dropMismatchedWallet(trace);
    }
    if (currentId === null) {
      return NWC_SIGN_IN_REQUIRED_RESULT;
    }
    return notConnected('failed');
  };

  /** An attempt that is closing or settled is dropping its pending secret. */
  const pendingToKeep = (): NwcPendingRecord | null => {
    if (attempt === null || attempt.phase === 'closing' || attempt.phase === 'settled') {
      return null;
    }
    return attempt.pending;
  };

  const displayToKeep = (): NwcDisplayRecord | null => {
    if (connection === null) {
      return null;
    }
    const state = store.getState();
    if (state.status !== 'connected') {
      return null;
    }
    return {
      balanceSats: state.balance === null ? null : state.balance.amount,
      address: state.address,
      capabilities: [...state.capabilities],
    };
  };

  /**
   * Makes the store match memory at this moment. Called from inside the store queue, after the
   * write that became stale. Connection is written before display.
   */
  const matchStoreToMemory = async (): Promise<void> => {
    const keptGeneration = generation;
    try {
      await deps.store.clear();
    } catch {
      return;
    }
    if (keptGeneration !== generation) {
      return;
    }
    const keptConnection = connection;
    const keptDisplay = displayToKeep();
    const keptPending = pendingToKeep();
    try {
      if (keptConnection !== null) {
        await deps.store.writeConnection(keptConnection);
      }
      if (keptGeneration !== generation) {
        await deps.store.clear();
        return;
      }
      if (connection === keptConnection && keptDisplay !== null) {
        await deps.store.writeDisplay(keptDisplay);
      }
      if (keptGeneration !== generation) {
        await deps.store.clear();
        return;
      }
      if (keptPending !== null && pendingToKeep() === keptPending) {
        await deps.store.writePending(keptPending);
      }
    } catch {
      return;
    }
    if (keptGeneration !== generation) {
      try {
        await deps.store.clear();
      } catch {
        // The next disconnect clears storage again.
      }
    }
  };

  const readWallet = async (fields: NwcStoredConnection): Promise<WalletRead> => {
    let client: NwcWalletClient | null = null;
    try {
      client = createWalletClient({
        relayUrls: [...fields.relays],
        walletPubkey: fields.walletPubkey,
        secret: fields.secret,
      });
      const info = await client.getInfo();
      const capabilities = capabilitiesFromInfo(info);
      if (capabilities.length === 0) {
        return { kind: 'no_pay_method' };
      }
      const balanceSats = await readBalanceSats(client, info);
      return {
        kind: 'ready',
        capabilities,
        balanceSats,
        lud16: lud16FromInfo(info),
        alias: aliasFromInfo(info),
      };
    } catch (error) {
      if (error instanceof Nip47UnsupportedEncryptionError) {
        return { kind: 'encryption_unsupported' };
      }
      return { kind: 'failed', error };
    } finally {
      closeQuietly(client);
    }
  };

  /**
   * Connection first, then the display cache. A crash cannot leave a display with no secret.
   * When this write's session is no longer current, the store is matched to memory after the
   * write returns, not from a snapshot taken when the write was requested.
   */
  const saveConnection = (
    saved: NwcStoredConnection,
    display: NwcDisplayRecord
  ): Promise<boolean> => {
    const writeGeneration = generation;
    return enqueueStore(async () => {
      try {
        await deps.store.writeConnection(saved);
      } catch {
        if (writeGeneration !== generation) {
          await matchStoreToMemory();
        }
        return false;
      }
      if (writeGeneration !== generation) {
        await matchStoreToMemory();
        return false;
      }
      try {
        await deps.store.writeDisplay(display);
      } catch {
        if (writeGeneration !== generation) {
          await matchStoreToMemory();
          return false;
        }
        // The secret is already stored. The display cache is rebuilt on the next load.
        return true;
      }
      if (writeGeneration !== generation) {
        await matchStoreToMemory();
        return false;
      }
      return true;
    });
  };

  /**
   * Asks the wallet again for a saved connection. A wallet error with a reconnect code moves to
   * `needs_reconnect`; any other failure keeps the cached state.
   */
  const refreshSaved = async (
    saved: NwcStoredConnection,
    refreshGeneration: number,
    hadDisplay: boolean
  ): Promise<void> => {
    if (!(await releaseStoredWallet(saved))) {
      return;
    }
    const isCurrent = () =>
      refreshGeneration === generation && operation === null && connection === saved;
    const read = await readWallet(saved);
    if (!(await releaseStoredWallet(saved))) {
      return;
    }
    if (refreshGeneration !== generation) {
      await enqueueStore(() => matchStoreToMemory());
      return;
    }
    if (!isCurrent()) {
      return;
    }
    if (read.kind === 'ready') {
      const display: NwcDisplayRecord = {
        balanceSats: read.balanceSats,
        address: textWithoutSecret(saved.lud16, saved.secret),
        capabilities: [...read.capabilities],
      };
      await enqueueStore(async () => {
        if (refreshGeneration !== generation) {
          await matchStoreToMemory();
          return;
        }
        if (operation !== null || connection !== saved) {
          return;
        }
        try {
          await deps.store.writeDisplay(display);
        } catch {
          // The cache only speeds up the next load.
          return;
        }
        if (refreshGeneration !== generation) {
          await matchStoreToMemory();
        }
      });
      if (isCurrent()) {
        lastReadyReadAtMs = clock.now();
        writeState(connectedState(display, saved.lud16, read.alias, saved.secret));
      }
      return;
    }
    if (read.kind === 'no_pay_method') {
      writeState(NEEDS_RECONNECT_STATES.permission_denied);
      return;
    }
    const reason =
      read.kind === 'failed' && read.error instanceof Nip47WalletError
        ? nwcReconnectReason(read.error.code)
        : null;
    if (reason !== null) {
      writeState(NEEDS_RECONNECT_STATES[reason]);
    } else if (!hadDisplay) {
      writeState(ERROR_UNREACHABLE);
    }
  };

  /**
   * One wallet read per connection and generation. A second caller for that same pair waits for
   * the first. A newer generation starts its own read.
   */
  const readSavedWallet = (
    saved: NwcStoredConnection,
    readGeneration: number,
    hadDisplay: boolean
  ): Promise<void> => {
    if (
      walletRead !== null &&
      walletRead.connection === saved &&
      walletRead.generation === readGeneration
    ) {
      return walletRead.promise;
    }
    const promise = refreshSaved(saved, readGeneration, hadDisplay).finally(() => {
      if (walletRead?.promise === promise) {
        walletRead = null;
      }
    });
    walletRead = { connection: saved, generation: readGeneration, promise };
    return promise;
  };

  const loadSaved = async (): Promise<void> => {
    const loadGeneration = generation;
    const loaded = await enqueueStore(async () => {
      let read: NwcConnectionReadResult;
      try {
        read = await deps.store.readConnection();
      } catch {
        read = { status: 'credential_unreadable' };
      }
      if (loadGeneration !== generation) {
        return { status: 'stale' as const };
      }
      if (read.status === 'saved') {
        let display: NwcDisplayRecord | null;
        try {
          display = await deps.store.readDisplay();
        } catch {
          display = null;
        }
        if (loadGeneration !== generation) {
          return { status: 'stale' as const };
        }
        return { status: 'saved' as const, connection: read.connection, display };
      }
      if (read.status === 'absent') {
        let display: NwcDisplayRecord | null;
        try {
          display = await deps.store.readDisplay();
        } catch {
          display = null;
        }
        // A display cache with no secret behind it is not a connected wallet.
        if (display !== null && loadGeneration === generation) {
          let pending: NwcPendingRecord | null = null;
          let pendingReadable = true;
          try {
            pending = await deps.store.readPending();
          } catch {
            pendingReadable = false;
          }
          if (pendingReadable && loadGeneration === generation) {
            try {
              await deps.store.clear();
              if (pending !== null && loadGeneration === generation) {
                await deps.store.writePending(pending);
              }
            } catch {
              // The next load tries again.
            }
          }
        }
      }
      return read.status === 'credential_unreadable'
        ? { status: 'credential_unreadable' as const }
        : { status: 'absent' as const };
    });

    if (loadGeneration !== generation || loaded.status === 'stale') {
      return;
    }
    if (loaded.status === 'saved') {
      if (!(await releaseStoredWallet(loaded.connection))) {
        return;
      }
      if (loadGeneration !== generation) {
        return;
      }
      connection = loaded.connection;
      if (loaded.display === null) {
        await readSavedWallet(loaded.connection, loadGeneration, false);
        return;
      }
      writeState(
        connectedState(loaded.display, loaded.connection.lud16, null, loaded.connection.secret)
      );
      void readSavedWallet(loaded.connection, loadGeneration, true);
      return;
    }
    connection = null;
    writeState(
      loaded.status === 'credential_unreadable'
        ? NEEDS_RECONNECT_STATES.credential_unreadable
        : BOOST_PAYMENT_STATE_NOT_SET_UP
    );
  };

  const ensureLoaded = (): Promise<void> => {
    if (loadPromise === null) {
      loadPromise = loadSaved().catch(() => {
        if (store.getState().status === 'checking') {
          writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
        }
      });
    }
    return loadPromise;
  };

  const finishOperation = (
    owner: symbol,
    state: BoostPaymentMethodState,
    failure: NwcConnectFailure | null
  ): void => {
    if (operation !== owner) {
      return;
    }
    operation = null;
    lastFailure = failure;
    writeState(state);
  };

  const stopListening = (current: ApprovalAttempt): void => {
    const unsubscribe = current.unsubscribe;
    const cancelTimer = current.cancelTimer;
    const cancelConflictTimer = current.cancelConflictTimer;
    current.unsubscribe = null;
    current.cancelTimer = null;
    current.cancelConflictTimer = null;
    try {
      unsubscribe?.();
    } catch {
      // The relay may already be gone.
    }
    cancelTimer?.();
    cancelConflictTimer?.();
  };

  const settleAttempt = (
    current: ApprovalAttempt,
    state: BoostPaymentMethodState,
    result: NwcConnectResult,
    failure: NwcConnectFailure | null
  ): void => {
    current.phase = 'settled';
    stopListening(current);
    if (attempt === current) {
      attempt = null;
    }
    finishOperation(current.operation, state, failure);
    current.resolve(result);
  };

  const failAttempt = async (
    current: ApprovalAttempt,
    failure: NwcConnectFailure | null,
    result: NwcConnectResult,
    state?: BoostPaymentMethodState
  ): Promise<void> => {
    if (current.phase === 'settled' || current.phase === 'closing') {
      return;
    }
    current.phase = 'closing';
    stopListening(current);
    await deletePendingQuietly();
    if (current.phase !== 'closing' || attempt !== current) {
      return;
    }
    settleAttempt(current, state ?? idleStateAfterFailure(current.priorState), result, failure);
  };

  const isAttemptCurrent = (current: ApprovalAttempt): boolean =>
    attempt === current && operation === current.operation && current.phase === 'completing';

  const completeApproval = async (
    current: ApprovalAttempt,
    event: NwcNostrEvent
  ): Promise<void> => {
    if (preferredNwcEncryption(event.tags) === null) {
      await failAttempt(current, 'encryption_unsupported', notConnected('failed'));
      return;
    }
    const candidate: NwcStoredConnection = {
      walletPubkey: event.pubkey.toLowerCase(),
      secret: current.pending.appSecret,
      relays: relaysFromEvent(event, relayOptions) ?? [...current.pending.relayUrls],
      lud16: null,
    };
    const stopped = await stopForMovedOwner(current.accountIdText);
    if (stopped !== null) {
      const failure = stopped.outcome === 'sign_in_required' ? null : 'failed';
      await failAttempt(current, failure, stopped);
      return;
    }
    const read = await readWallet(candidate);
    if (!isAttemptCurrent(current)) {
      return;
    }
    if (read.kind === 'no_pay_method') {
      await failAttempt(
        current,
        'failed',
        notConnected('failed'),
        NEEDS_RECONNECT_STATES.permission_denied
      );
      return;
    }
    if (read.kind !== 'ready') {
      const failure = read.kind === 'encryption_unsupported' ? 'encryption_unsupported' : 'failed';
      await failAttempt(current, failure, notConnected('failed'));
      return;
    }
    const lud16 = textWithoutSecret(read.lud16, candidate.secret);
    const stillCurrent = await stopForMovedOwner(current.accountIdText);
    if (stillCurrent !== null) {
      const failure = stillCurrent.outcome === 'sign_in_required' ? null : 'failed';
      await failAttempt(current, failure, stillCurrent);
      return;
    }
    const saved = withAccount({ ...candidate, lud16 }, current.accountIdText);
    const display: NwcDisplayRecord = {
      balanceSats: read.balanceSats,
      address: lud16,
      capabilities: [...read.capabilities],
    };
    if (!(await saveConnection(saved, display))) {
      if (isAttemptCurrent(current)) {
        await failAttempt(current, 'failed', notConnected('failed'));
      }
      return;
    }
    if (!isAttemptCurrent(current)) {
      return;
    }
    await deletePendingQuietly();
    if (!isAttemptCurrent(current)) {
      return;
    }
    connection = saved;
    lastReadyReadAtMs = clock.now();
    settleAttempt(
      current,
      connectedState(display, lud16, read.alias, saved.secret),
      CONNECTED,
      null
    );
  };

  const finishConfirm = (current: ApprovalAttempt): void => {
    if (current.phase !== 'confirming' || attempt !== current || current.acceptedEvent === null) {
      return;
    }
    const event = current.acceptedEvent;
    current.phase = 'completing';
    stopListening(current);
    void completeApproval(current, event).catch(() =>
      failAttempt(current, 'failed', notConnected('failed'))
    );
  };

  /** Keeps the original deadline when the window was already armed. */
  const armConflictWindow = (current: ApprovalAttempt): void => {
    if (current.confirmUntilMs === null) {
      current.confirmUntilMs = clock.now() + NWC_APPROVAL_CONFLICT_WINDOW_MS;
    }
    current.cancelConflictTimer?.();
    const delay = current.confirmUntilMs - clock.now();
    current.cancelConflictTimer = clock.setTimer(
      () => {
        current.cancelConflictTimer = null;
        finishConfirm(current);
      },
      Math.max(0, delay)
    );
  };

  const handleInfoEvent = (current: ApprovalAttempt, event: unknown): void => {
    if (attempt !== current) {
      return;
    }
    if (current.phase !== 'listening' && current.phase !== 'confirming') {
      return;
    }
    if (!isApprovalEvent(event, current.pending, clock.now(), verifyEvent)) {
      return;
    }
    if (current.phase === 'confirming') {
      const accepted = current.acceptedEvent;
      if (accepted !== null && event.pubkey.toLowerCase() !== accepted.pubkey.toLowerCase()) {
        void failAttempt(current, 'conflict', notConnected('failed'));
      }
      return;
    }
    current.acceptedEvent = event;
    current.phase = 'confirming';
    armConflictWindow(current);
  };

  /** Opens a fresh subscription for `current`. Returns false when the relay could not be asked. */
  const listenForApproval = (current: ApprovalAttempt): boolean => {
    const previous = current.unsubscribe;
    current.unsubscribe = null;
    try {
      previous?.();
    } catch {
      // The old subscription may already be closed.
    }
    let unsubscribe: () => void;
    try {
      unsubscribe = subscribeInfoEvents({
        relayUrls: current.pending.relayUrls,
        appPubkey: current.pending.appPubkey,
        onEvent: (event) => handleInfoEvent(current, event),
      });
    } catch {
      return false;
    }
    if (current.phase === 'listening' || current.phase === 'confirming') {
      current.unsubscribe = unsubscribe;
    } else {
      // An event delivered during subscribe already left the listen phases.
      try {
        unsubscribe();
      } catch {
        // Nothing left to close.
      }
    }
    return true;
  };

  const isExpired = (pending: NwcPendingRecord): boolean => {
    const elapsed = clock.now() - pending.startedAtMs;
    return elapsed >= NWC_APPROVAL_TIMEOUT_MS || elapsed < -NWC_APPROVAL_TIMEOUT_MS;
  };

  const armTimeout = (current: ApprovalAttempt): void => {
    current.cancelTimer?.();
    const remaining = current.pending.startedAtMs + NWC_APPROVAL_TIMEOUT_MS - clock.now();
    current.cancelTimer = clock.setTimer(
      () => {
        current.cancelTimer = null;
        if (attempt !== current || current.phase !== 'listening') {
          return;
        }
        if (!isExpired(current.pending)) {
          armTimeout(current);
          return;
        }
        void failAttempt(current, 'timed_out', notConnected('timed_out'));
      },
      Math.max(0, remaining)
    );
  };

  const createAttempt = (
    owner: symbol,
    pending: NwcPendingRecord,
    priorState: BoostPaymentMethodState
  ): ApprovalAttempt => {
    let resolveResult: (result: NwcConnectResult) => void = () => undefined;
    const result = new Promise<NwcConnectResult>((resolve) => {
      resolveResult = resolve;
    });
    return {
      operation: owner,
      pending,
      accountIdText: pending.accountIdText ?? null,
      priorState,
      phase: 'listening',
      acceptedEvent: null,
      confirmUntilMs: null,
      unsubscribe: null,
      cancelTimer: null,
      cancelConflictTimer: null,
      resolve: resolveResult,
      result,
    };
  };

  const createPendingRecord = (): NwcPendingRecord => {
    const secretBytes = randomBytes(NWC_KEY_BYTES);
    const stateBytes = randomBytes(NWC_KEY_BYTES);
    if (secretBytes.length !== NWC_KEY_BYTES || stateBytes.length !== NWC_KEY_BYTES) {
      throw new Error('Could not generate a wallet approval key.');
    }
    return {
      appSecret: bytesToHex(secretBytes),
      appPubkey: getPublicKey(secretBytes),
      state: bytesToHex(stateBytes),
      relayUrls: [approvalRelayUrl],
      startedAtMs: clock.now(),
    };
  };

  const clearApprovalStart = (owner: symbol): void => {
    if (pendingStart?.owner === owner) {
      pendingStart = null;
    }
    if (approvalStartOwner === owner) {
      approvalStartOwner = null;
    }
  };

  const startApproval = async (
    buildUrl: (pending: NwcPendingRecord) => string,
    accountIdText: string | null
  ): Promise<NwcConnectResult> => {
    if (operation !== null) {
      return IN_FLIGHT;
    }
    const owner = Symbol('nwc-approval');
    operation = owner;
    approvalStartOwner = owner;
    await ensureLoaded();
    if (operation !== owner) {
      clearApprovalStart(owner);
      return notConnected('cancelled');
    }
    generation += 1;
    lastFailure = null;
    const priorState = store.getState();
    writeState(BOOST_PAYMENT_STATE_CONNECTING);

    let pending: NwcPendingRecord;
    const writeGeneration = generation;
    try {
      pending = createPendingRecord();
      if (accountIdText !== null) {
        pending = { ...pending, accountIdText };
      }
      pendingStart = { owner, startedAtMs: pending.startedAtMs, priorState };
    } catch {
      clearApprovalStart(owner);
      if (writeGeneration !== generation) {
        await enqueueStore(() => matchStoreToMemory());
      }
      if (operation !== owner) {
        return notConnected('cancelled');
      }
      finishOperation(owner, idleStateAfterFailure(priorState), 'failed');
      return notConnected('failed');
    }
    const wrotePending = await enqueueStore(async () => {
      try {
        await deps.store.writePending(pending);
      } catch {
        if (writeGeneration !== generation) {
          await matchStoreToMemory();
        }
        return false;
      }
      if (writeGeneration !== generation) {
        await matchStoreToMemory();
        return false;
      }
      return true;
    });
    if (!wrotePending) {
      clearApprovalStart(owner);
      if (operation !== owner) {
        return notConnected('cancelled');
      }
      finishOperation(owner, idleStateAfterFailure(priorState), 'failed');
      return notConnected('failed');
    }
    if (operation !== owner) {
      clearApprovalStart(owner);
      return notConnected('cancelled');
    }

    const current = createAttempt(owner, pending, priorState);
    attempt = current;
    clearApprovalStart(owner);
    if (!listenForApproval(current)) {
      await failAttempt(current, 'failed', notConnected('failed'));
      return current.result;
    }
    if (current.phase === 'listening') {
      armTimeout(current);
    }

    try {
      await deps.openUrl(buildUrl(pending));
    } catch {
      if (current.phase === 'listening') {
        await failAttempt(current, 'unavailable', notConnected('unavailable'));
      }
    }
    return current.result;
  };

  const connect = async (): Promise<NwcConnectResult> => {
    try {
      const accountIdText = await accountForNewSave();
      if (accountIdText === 'refused') {
        return NWC_SIGN_IN_REQUIRED_RESULT;
      }
      return await startApproval(
        (pending) => buildWalletAuthUrl(pending, approvalRelayUrl),
        accountIdText
      );
    } catch {
      return notConnected('failed');
    }
  };

  const openAlbyHub = async (): Promise<NwcConnectResult> => {
    if (operation !== null || approvalPreflight !== null) {
      return IN_FLIGHT;
    }
    const preflight = Symbol('nwc-albyhub');
    approvalPreflight = preflight;
    try {
      const accountIdText = await accountForNewSave();
      if (approvalPreflight !== preflight) {
        return notConnected('cancelled');
      }
      approvalPreflight = null;
      if (accountIdText === 'refused') {
        return NWC_SIGN_IN_REQUIRED_RESULT;
      }
      return await startApproval(
        (pending) =>
          buildAlbyHubUrl(pending, {
            appName: deps.appName,
            relayUrl: approvalRelayUrl,
            returnTo: deps.returnTo,
          }),
        accountIdText
      );
    } catch {
      if (approvalPreflight === preflight) {
        approvalPreflight = null;
      }
      return notConnected('failed');
    }
  };

  const connectWithUri = async (uri: string): Promise<NwcConnectResult> => {
    if (operation !== null) {
      return IN_FLIGHT;
    }
    const accountIdText = await accountForNewSave();
    if (accountIdText === 'refused') {
      return NWC_SIGN_IN_REQUIRED_RESULT;
    }
    const parsed = parseNwcConnectionString(uri, relayOptions);
    if (!parsed.ok) {
      lastFailure = 'invalid';
      return notConnected('invalid');
    }
    const owner = Symbol('nwc-paste');
    operation = owner;
    let priorState: BoostPaymentMethodState = BOOST_PAYMENT_STATE_NOT_SET_UP;
    try {
      await ensureLoaded();
      if (operation !== owner) {
        return notConnected('cancelled');
      }
      generation += 1;
      lastFailure = null;
      priorState = store.getState();
      writeState(BOOST_PAYMENT_STATE_CONNECTING);

      const stopped = await stopForMovedOwner(accountIdText);
      if (stopped !== null) {
        if (operation !== owner) {
          return notConnected('cancelled');
        }
        const failure = stopped.outcome === 'sign_in_required' ? null : 'failed';
        finishOperation(
          owner,
          connection === null ? BOOST_PAYMENT_STATE_NOT_SET_UP : store.getState(),
          failure
        );
        return stopped;
      }

      const read = await readWallet(parsed.fields);
      if (operation !== owner) {
        return notConnected('cancelled');
      }
      if (read.kind === 'no_pay_method') {
        finishOperation(owner, NEEDS_RECONNECT_STATES.permission_denied, 'failed');
        return notConnected('failed');
      }
      if (read.kind !== 'ready') {
        const failure =
          read.kind === 'encryption_unsupported' ? 'encryption_unsupported' : 'failed';
        finishOperation(owner, idleStateAfterFailure(priorState), failure);
        return notConnected('failed');
      }
      const lud16 = textWithoutSecret(parsed.fields.lud16 ?? read.lud16, parsed.fields.secret);
      const stillCurrent = await stopForMovedOwner(accountIdText);
      if (stillCurrent !== null) {
        if (operation !== owner) {
          return notConnected('cancelled');
        }
        const failure = stillCurrent.outcome === 'sign_in_required' ? null : 'failed';
        finishOperation(owner, BOOST_PAYMENT_STATE_NOT_SET_UP, failure);
        return stillCurrent;
      }
      const saved = withAccount({ ...parsed.fields, lud16 }, accountIdText);
      const display: NwcDisplayRecord = {
        balanceSats: read.balanceSats,
        address: lud16,
        capabilities: [...read.capabilities],
      };
      if (!(await saveConnection(saved, display))) {
        if (operation !== owner) {
          return notConnected('cancelled');
        }
        finishOperation(owner, idleStateAfterFailure(priorState), 'failed');
        return notConnected('failed');
      }
      if (operation !== owner) {
        return notConnected('cancelled');
      }
      connection = saved;
      lastReadyReadAtMs = clock.now();
      finishOperation(owner, connectedState(display, lud16, read.alias, saved.secret), null);
      return CONNECTED;
    } catch {
      finishOperation(owner, idleStateAfterFailure(priorState), 'failed');
      return notConnected('failed');
    } finally {
      if (operation === owner) {
        operation = null;
      }
    }
  };

  const cancelConnect = async (): Promise<void> => {
    try {
      const active = attempt;
      if (active !== null) {
        if (active.phase === 'settled' || active.phase === 'closing') {
          return;
        }
        generation += 1;
        await failAttempt(active, null, notConnected('cancelled'));
        return;
      }
      const starting = pendingStart;
      if (starting !== null && operation === starting.owner) {
        generation += 1;
        operation = null;
        clearApprovalStart(starting.owner);
        lastFailure = null;
        writeState(idleStateAfterFailure(starting.priorState));
        await enqueueStore(async () => {
          try {
            await deps.store.deletePending();
          } catch {
            // The next approval replaces the pending record.
          }
        });
        return;
      }
      if (operation !== null && approvalStartOwner === operation) {
        const owner = operation;
        generation += 1;
        operation = null;
        clearApprovalStart(owner);
        lastFailure = null;
        return;
      }
      if (approvalPreflight !== null) {
        approvalPreflight = null;
        lastFailure = null;
      }
    } catch {
      // Cancel is best effort and never rejects.
    }
  };

  const resume = async (): Promise<void> => {
    try {
      const bound = await readBoundOwner();
      if (bound.kind === 'owner' && bound.accountIdText === null) {
        if (attempt !== null && attempt.phase !== 'settled' && attempt.phase !== 'closing') {
          await failAttempt(attempt, null, NWC_SIGN_IN_REQUIRED_RESULT);
        }
        operation = null;
        await dropMismatchedWallet(false);
        return;
      }
      const active = attempt;
      if (active !== null) {
        if (bound.kind === 'owner' && active.accountIdText !== bound.accountIdText) {
          await failAttempt(active, 'failed', notConnected('failed'));
          if (connection !== null) {
            await releaseStoredWallet(connection);
          }
          return;
        }
        if (active.phase === 'confirming') {
          if (!listenForApproval(active)) {
            await failAttempt(active, 'failed', notConnected('failed'));
            return;
          }
          if (active.phase !== 'confirming') {
            return;
          }
          if (active.confirmUntilMs !== null && clock.now() >= active.confirmUntilMs) {
            finishConfirm(active);
            return;
          }
          armConflictWindow(active);
          return;
        }
        if (active.phase !== 'listening') {
          return;
        }
        if (isExpired(active.pending)) {
          await failAttempt(active, 'timed_out', notConnected('timed_out'));
          return;
        }
        if (!listenForApproval(active)) {
          await failAttempt(active, 'failed', notConnected('failed'));
          return;
        }
        if (active.phase === 'listening') {
          armTimeout(active);
        }
        return;
      }
      if (operation !== null) {
        return;
      }

      const owner = Symbol('nwc-resume');
      operation = owner;
      await ensureLoaded();
      if (operation !== owner) {
        return;
      }
      let pending: NwcPendingRecord | null = null;
      try {
        pending = await enqueueStore(() => deps.store.readPending());
      } catch {
        pending = null;
      }
      if (operation !== owner) {
        return;
      }
      if (pending === null) {
        operation = null;
        return;
      }
      if (connection !== null && !(await releaseStoredWallet(connection))) {
        if (operation === owner) {
          operation = null;
        }
        return;
      }
      const ownerNow = await readBoundOwner();
      if (
        ownerNow.kind === 'owner' &&
        (ownerNow.accountIdText === null || pending.accountIdText !== ownerNow.accountIdText)
      ) {
        await deletePendingQuietly();
        if (operation === owner) {
          operation = null;
        }
        if (ownerNow.accountIdText === null) {
          await dropMismatchedWallet(false);
        }
        return;
      }
      if (isExpired(pending)) {
        await deletePendingQuietly();
        finishOperation(owner, idleStateAfterFailure(store.getState()), 'timed_out');
        return;
      }

      generation += 1;
      const current = createAttempt(owner, pending, store.getState());
      attempt = current;
      writeState(BOOST_PAYMENT_STATE_CONNECTING);
      if (!listenForApproval(current)) {
        await failAttempt(current, 'failed', notConnected('failed'));
        return;
      }
      if (current.phase === 'listening') {
        armTimeout(current);
      }
    } catch {
      // Resume is best effort; the next foreground or page load tries again.
    }
  };

  /**
   * Drops the in-memory wallet before the store clear runs. A store call already in flight does
   * not delay that drop, and it does not keep `getPaymentProvider` waiting.
   */
  const disconnect = async (): Promise<void> => {
    generation += 1;
    pendingStart = null;
    approvalStartOwner = null;
    approvalPreflight = null;
    const active = attempt;
    attempt = null;
    operation = null;
    connection = null;
    lastFailure = null;
    lastReadyReadAtMs = null;
    if (active !== null && active.phase !== 'settled') {
      active.phase = 'settled';
      stopListening(active);
      active.resolve(notConnected('cancelled'));
    }
    writeState(BOOST_PAYMENT_STATE_NOT_SET_UP);
    const callsAhead = storeQueueDepth;
    const clearing = enqueueStore(() => deps.store.clear()).catch(() => undefined);
    if (callsAhead === 0) {
      await clearing;
    }
  };

  const getPaymentProvider = async (): Promise<BoostPaymentProvider | null> => {
    if (connection === null && store.getState().status !== 'checking') {
      return null;
    }
    await ensureLoaded();
    if (connection !== null && !(await releaseStoredWallet(connection))) {
      return null;
    }
    const state = store.getState();
    if (state.status !== 'connected' || connection === null) {
      return null;
    }
    const paying = connection;
    const { walletPubkey, secret, relays } = paying;
    return createNwcPaymentProvider(
      {
        walletPubkey,
        secret,
        relays,
        capabilities: state.capabilities,
      },
      (code) => {
        const reason = nwcReconnectReason(code);
        // A disconnect or a new connection since this provider was built keeps its own state.
        if (reason !== null && connection === paying) {
          writeState(NEEDS_RECONNECT_STATES[reason]);
        }
        return reason;
      }
    );
  };

  const refresh = (options?: { minAgeMs?: number }): Promise<void> => {
    const run = async (): Promise<void> => {
      await ensureLoaded();
      const saved = connection;
      if (saved === null || store.getState().status !== 'connected') {
        return;
      }
      const minAgeMs = options?.minAgeMs;
      if (
        walletRead === null &&
        minAgeMs !== undefined &&
        lastReadyReadAtMs !== null &&
        clock.now() - lastReadyReadAtMs < minAgeMs
      ) {
        return;
      }
      await readSavedWallet(saved, generation, true);
    };
    return run();
  };

  const subscribe = (listener: () => void): (() => void) => {
    const unsubscribe = store.subscribe(listener);
    if (!didScheduleLoad) {
      didScheduleLoad = true;
      queueMicrotask(() => {
        void ensureLoaded();
      });
    }
    return unsubscribe;
  };

  return {
    descriptor,
    getState: store.getState,
    subscribe,
    connect,
    disconnect,
    getPaymentProvider,
    connectWithUri,
    openAlbyHub,
    cancelConnect,
    approvalStartedAtMs: () => attempt?.pending.startedAtMs ?? pendingStart?.startedAtMs ?? null,
    resume,
    lastConnectFailure: () => lastFailure,
    refresh,
    connectedWalletPubkeyPreview: () => {
      if (connection === null || store.getState().status !== 'connected') {
        return null;
      }
      return walletPubkeyPreview(connection.walletPubkey);
    },
  };
}

import { Nip47UnsupportedEncryptionError, Nip47WalletError } from '@getalby/sdk/nwc';
import { describe, expect, it, vi } from 'vitest';

import type {
  NwcClock,
  NwcControllerDeps,
  NwcControllerStore,
  NwcDisplayRecord,
  NwcInfoEventSubscriber,
  NwcPendingRecord,
  NwcStoredConnection,
  NwcWalletClient,
  NwcWalletInfo,
} from './nwcApproval.js';
import {
  createNwcController,
  NWC_APPROVAL_CLOCK_SKEW_MS,
  NWC_APPROVAL_CONFLICT_WINDOW_MS,
  NWC_APPROVAL_FUTURE_LIMIT_MS,
  NWC_APPROVAL_TIMEOUT_MS,
  NWC_SIGN_IN_REQUIRED_RESULT,
  NWC_WALLET_OWNER_MISMATCH_TRACE,
  nwcReconnectReason,
} from './nwcApproval.js';

const APP_SECRET_HEX = '01'.repeat(32);
const STATE_HEX = '02'.repeat(32);
const WALLET_PUBKEY = 'b'.repeat(64);
const PASTED_SECRET = 'a'.repeat(64);
const RELAY = 'wss://relay.getalby.com/v1';
const CLOCK_START_MS = 1_000_000;
const FULL_INFO: NwcWalletInfo = {
  methods: ['pay_invoice', 'pay_keysend', 'get_balance', 'get_info'],
  lud16: 'listener@example.com',
};
const PASTED_URI = `nostr+walletconnect://${WALLET_PUBKEY}?relay=${encodeURIComponent(
  'wss://relay.example/v1'
)}&secret=${PASTED_SECRET}`;

type StoreInit = {
  connection?: NwcStoredConnection | null;
  pending?: NwcPendingRecord | null;
  display?: NwcDisplayRecord | null;
  unreadable?: boolean;
};

const createMemoryStore = (init: StoreInit = {}) => {
  const records = {
    connection: init.connection ?? null,
    pending: init.pending ?? null,
    display: init.display ?? null,
  };
  const store: NwcControllerStore = {
    readConnection: async () => {
      if (init.unreadable === true) {
        return { status: 'credential_unreadable' };
      }
      return records.connection === null
        ? { status: 'absent' }
        : { status: 'saved', connection: records.connection };
    },
    writeConnection: async (connection) => {
      records.connection = connection;
    },
    readPending: async () => records.pending,
    writePending: async (pending) => {
      records.pending = pending;
    },
    deletePending: async () => {
      records.pending = null;
    },
    readDisplay: async () => records.display,
    writeDisplay: async (display) => {
      records.display = display;
    },
    clear: async () => {
      records.connection = null;
      records.pending = null;
      records.display = null;
    },
  };
  return { store, records };
};

const createFakeClock = () => {
  let now = CLOCK_START_MS;
  let timers: { at: number; callback: () => void; active: boolean }[] = [];
  const clock: NwcClock = {
    now: () => now,
    setTimer: (callback, delayMs) => {
      const timer = { at: now + delayMs, callback, active: true };
      timers.push(timer);
      return () => {
        timer.active = false;
      };
    },
  };
  const advance = (ms: number) => {
    now += ms;
    const due = timers.filter((timer) => timer.active && timer.at <= now);
    timers = timers.filter((timer) => !due.includes(timer));
    for (const timer of due) {
      timer.active = false;
      timer.callback();
    }
  };
  return { clock, advance };
};

const createFakeRelay = () => {
  const subscriptions: {
    appPubkey: string;
    onEvent: (event: unknown) => void;
    closed: boolean;
  }[] = [];
  const subscribeInfoEvents = vi.fn<NwcInfoEventSubscriber>(({ appPubkey, onEvent }) => {
    const subscription = { appPubkey, onEvent, closed: false };
    subscriptions.push(subscription);
    return () => {
      subscription.closed = true;
    };
  });
  const emit = (event: unknown) => {
    for (const subscription of subscriptions) {
      if (!subscription.closed) {
        subscription.onEvent(event);
      }
    }
  };
  return { subscribeInfoEvents, subscriptions, emit };
};

/** The first call is the app secret (`01…`), the second the approval state (`02…`). */
const sequenceRandomBytes = () => {
  let call = 0;
  return (length: number) => {
    call += 1;
    return new Uint8Array(length).fill(call);
  };
};

type SetupOptions = {
  initial?: StoreInit;
  getInfo?: () => Promise<NwcWalletInfo>;
  getBalance?: () => Promise<{ balance: number }>;
  deps?: Partial<NwcControllerDeps>;
};

const setup = (options: SetupOptions = {}) => {
  const memory = createMemoryStore(options.initial);
  const time = createFakeClock();
  const relay = createFakeRelay();
  const client: NwcWalletClient = {
    getInfo: vi.fn(options.getInfo ?? (async () => FULL_INFO)),
    getBalance: vi.fn(options.getBalance ?? (async () => ({ balance: 21_999 }))),
    close: vi.fn(),
  };
  const createWalletClient = vi.fn(() => client);
  const openUrl = vi.fn(async (_url: string) => undefined);
  const verifyEvent = vi.fn(() => true);
  const controller = createNwcController({
    store: memory.store,
    openUrl,
    appName: 'Podverse',
    relayUrl: RELAY,
    allowInsecureRelay: false,
    returnTo: null,
    verifyEvent,
    subscribeInfoEvents: relay.subscribeInfoEvents,
    clock: time.clock,
    randomBytes: sequenceRandomBytes(),
    createWalletClient,
    ...options.deps,
  });
  return { controller, memory, time, relay, createWalletClient, openUrl, verifyEvent, client };
};

const flush = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
};

const requirePending = (records: { pending: NwcPendingRecord | null }): NwcPendingRecord => {
  if (records.pending === null) {
    throw new Error('Expected a pending approval record.');
  }
  return records.pending;
};

const openedUrl = (openUrl: { mock: { calls: unknown[][] } }): string => {
  const url = openUrl.mock.calls[0]?.[0];
  if (typeof url !== 'string') {
    throw new Error('Expected a URL to be opened.');
  }
  return url;
};

const infoEvent = (tags: string[][], options?: { createdAt?: number; pubkey?: string }) => ({
  id: 'e'.repeat(64),
  pubkey: options?.pubkey ?? WALLET_PUBKEY,
  created_at: options?.createdAt ?? Math.floor(CLOCK_START_MS / 1000),
  kind: 13194,
  tags,
  content: 'pay_invoice pay_keysend get_balance get_info',
  sig: 'f'.repeat(128),
});

const settleConflictWindow = (time: { advance: (ms: number) => void }) => {
  time.advance(NWC_APPROVAL_CONFLICT_WINDOW_MS);
};

const SAVED_CONNECTION: NwcStoredConnection = {
  walletPubkey: WALLET_PUBKEY,
  secret: PASTED_SECRET,
  relays: [RELAY],
  lud16: 'listener@example.com',
};

const SAVED_DISPLAY: NwcDisplayRecord = {
  balanceSats: 21,
  address: 'listener@example.com',
  capabilities: ['invoice', 'keysend'],
};

describe('createNwcController wallet link', () => {
  it('saves the connection from a verified approval and keeps the secret out of the link', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();

    const pending = requirePending(t.memory.records);
    expect(pending.appSecret).toBe(APP_SECRET_HEX);
    expect(pending.state).toBe(STATE_HEX);
    expect(pending.startedAtMs).toBe(CLOCK_START_MS);

    const url = openedUrl(t.openUrl);
    expect(url.startsWith(`nostr+walletauth://${pending.appPubkey}?`)).toBe(true);
    expect(url).toContain(`relay=${encodeURIComponent(RELAY)}`);
    expect(url).toContain(`state=${STATE_HEX}`);
    expect(url).toContain('request_methods=pay_invoice%20pay_keysend%20get_balance%20get_info');
    expect(url).not.toContain('make_invoice');
    expect(url).not.toContain('list_transactions');
    expect(url).not.toContain('max_amount');
    expect(url).not.toContain('budget_renewal');
    expect(url).not.toContain(APP_SECRET_HEX);
    expect(url).not.toContain('secret=');
    expect(t.controller.getState()).toEqual({ status: 'connecting' });

    t.relay.emit(
      infoEvent([
        ['p', pending.appPubkey],
        ['state', STATE_HEX],
        ['encryption', 'nip44_v2 nip04'],
      ])
    );
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    expect(t.createWalletClient).toHaveBeenCalledWith({
      relayUrls: [RELAY],
      walletPubkey: WALLET_PUBKEY,
      secret: APP_SECRET_HEX,
    });
    expect(t.memory.records.connection).toEqual({
      walletPubkey: WALLET_PUBKEY,
      secret: APP_SECRET_HEX,
      relays: [RELAY],
      lud16: 'listener@example.com',
    });
    expect(t.memory.records.display).toEqual(SAVED_DISPLAY);
    expect(t.memory.records.pending).toBeNull();
    expect(t.controller.getState()).toEqual({
      status: 'connected',
      displayName: null,
      capabilities: ['invoice', 'keysend'],
      balance: { amount: 21, unit: 'sat' },
      address: 'listener@example.com',
      publicKey: null,
    });
    expect(JSON.stringify(t.controller.getState())).not.toContain(APP_SECRET_HEX);
    expect(t.relay.subscriptions.every((subscription) => subscription.closed)).toBe(true);
  });

  it.each([
    [
      'a bad signature',
      false,
      (appPubkey: string) => [
        ['p', appPubkey],
        ['state', STATE_HEX],
      ],
    ],
    [
      'a wrong p tag',
      true,
      () => [
        ['p', 'c'.repeat(64)],
        ['state', STATE_HEX],
      ],
    ],
    [
      'a mismatched state',
      true,
      (appPubkey: string) => [
        ['p', appPubkey],
        ['state', '03'.repeat(32)],
      ],
    ],
  ])('ignores an info event with %s', async (_label, signatureValid, tagsFor) => {
    const t = setup();
    t.verifyEvent.mockReturnValue(signatureValid);
    void t.controller.connect();
    await flush();

    t.relay.emit(infoEvent(tagsFor(requirePending(t.memory.records).appPubkey)));
    settleConflictWindow(t.time);
    await flush();

    expect(t.controller.getState()).toEqual({ status: 'connecting' });
    expect(t.createWalletClient).not.toHaveBeenCalled();
    expect(t.memory.records.connection).toBeNull();
  });

  it('accepts a verified event with a p tag and no state tag', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();

    t.relay.emit(infoEvent([['p', requirePending(t.memory.records).appPubkey]]));
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    expect(t.controller.getState().status).toBe('connected');
  });

  it('does not treat a callback object or a resume as approval', async () => {
    const t = setup();
    void t.controller.connect();
    await flush();

    t.relay.emit({ secret: APP_SECRET_HEX, relay: RELAY, pubkey: WALLET_PUBKEY });
    await t.controller.resume();
    settleConflictWindow(t.time);
    await flush();

    expect(t.controller.getState()).toEqual({ status: 'connecting' });
    expect(t.createWalletClient).not.toHaveBeenCalled();
    expect(t.memory.records.connection).toBeNull();
  });

  it('times out after the 10 minute approval window', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();

    t.time.advance(NWC_APPROVAL_TIMEOUT_MS - 1);
    await flush();
    expect(t.controller.getState()).toEqual({ status: 'connecting' });

    t.time.advance(1);

    await expect(result).resolves.toEqual({ outcome: 'not_connected', reason: 'timed_out' });
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.controller.lastConnectFailure()).toBe('timed_out');
    expect(t.memory.records.pending).toBeNull();
    expect(t.relay.subscriptions.every((subscription) => subscription.closed)).toBe(true);
  });

  it('reports the approval start time while waiting and clears it after settling', async () => {
    const t = setup();
    expect(t.controller.approvalStartedAtMs()).toBeNull();

    const result = t.controller.connect();
    await flush();
    expect(t.controller.approvalStartedAtMs()).toBe(CLOCK_START_MS);

    t.relay.emit(infoEvent([['p', requirePending(t.memory.records).appPubkey]]));
    settleConflictWindow(t.time);
    await expect(result).resolves.toEqual({ outcome: 'connected' });
    expect(t.controller.approvalStartedAtMs()).toBeNull();
  });

  it('cancels an approval in flight and restores a saved connection', async () => {
    const t = setup({ initial: { connection: SAVED_CONNECTION, display: SAVED_DISPLAY } });
    await t.controller.getPaymentProvider();
    await flush();

    const result = t.controller.connect();
    await flush();
    expect(t.controller.getState().status).toBe('connecting');

    await t.controller.cancelConnect();

    await expect(result).resolves.toEqual({ outcome: 'not_connected', reason: 'cancelled' });
    expect(t.controller.lastConnectFailure()).toBeNull();
    expect(t.memory.records.connection).toEqual(SAVED_CONNECTION);
    expect(t.memory.records.pending).toBeNull();
    expect(t.controller.getState().status).toBe('connected');
    expect(t.controller.approvalStartedAtMs()).toBeNull();
    expect(t.relay.subscriptions.every((subscription) => subscription.closed)).toBe(true);
  });

  it('cancels the Alby Hub action before its preflight finishes', async () => {
    let release = (_value: string | null): void => undefined;
    const ownerGate = new Promise<string | null>((resolve) => {
      release = resolve;
    });
    const t = setup({ deps: { currentOwner: async () => await ownerGate } });

    const opening = t.controller.openAlbyHub();
    await flush();
    await t.controller.cancelConnect();
    release('account1');

    await expect(opening).resolves.toEqual({ outcome: 'not_connected', reason: 'cancelled' });
    expect(t.openUrl).not.toHaveBeenCalled();
    expect(t.memory.records).toEqual({ connection: null, pending: null, display: null });
    expect(t.controller.lastConnectFailure()).toBeNull();
  });

  it('cancels an approval while its pending record write is still in flight', async () => {
    const t = setup();
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered = (): void => undefined;
    const enteredGate = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const writePending = t.memory.store.writePending.bind(t.memory.store);
    t.memory.store.writePending = async (pending) => {
      entered();
      await gate;
      await writePending(pending);
    };

    const connecting = t.controller.connect();
    await enteredGate;
    expect(t.controller.approvalStartedAtMs()).toBe(CLOCK_START_MS);

    const cancelling = t.controller.cancelConnect();
    release();
    await cancelling;

    await expect(connecting).resolves.toEqual({ outcome: 'not_connected', reason: 'cancelled' });
    expect(t.controller.lastConnectFailure()).toBeNull();
    expect(t.memory.records).toEqual({ connection: null, pending: null, display: null });
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.controller.approvalStartedAtMs()).toBeNull();
  });

  it('starts nothing for a second connect while one is in flight', async () => {
    const t = setup();
    void t.controller.connect();

    await expect(t.controller.connect()).resolves.toEqual({ outcome: 'in_flight' });
    await flush();
    await expect(t.controller.openAlbyHub()).resolves.toEqual({ outcome: 'in_flight' });
    await expect(t.controller.connectWithUri(PASTED_URI)).resolves.toEqual({
      outcome: 'in_flight',
    });
    expect(t.openUrl).toHaveBeenCalledTimes(1);
  });

  it('returns unavailable and leaves the method not set up when the link cannot open', async () => {
    const t = setup({
      deps: {
        openUrl: vi.fn(async () => {
          throw new Error('No app can open this link');
        }),
      },
    });

    await expect(t.controller.connect()).resolves.toEqual({
      outcome: 'not_connected',
      reason: 'unavailable',
    });
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.controller.lastConnectFailure()).toBe('unavailable');
    expect(t.memory.records.pending).toBeNull();
  });

  it('saves nothing when the wallet lists no supported encryption', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();

    t.relay.emit(
      infoEvent([
        ['p', requirePending(t.memory.records).appPubkey],
        ['encryption', 'nip99'],
      ])
    );
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'not_connected', reason: 'failed' });
    expect(t.controller.lastConnectFailure()).toBe('encryption_unsupported');
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.createWalletClient).not.toHaveBeenCalled();
    expect(t.memory.records.connection).toBeNull();
    expect(t.memory.records.pending).toBeNull();
  });

  it('does not keep a connection that grants no pay method', async () => {
    const t = setup({ getInfo: async () => ({ methods: ['get_balance', 'get_info'] }) });
    const result = t.controller.connect();
    await flush();

    t.relay.emit(infoEvent([['p', requirePending(t.memory.records).appPubkey]]));
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'not_connected', reason: 'failed' });
    expect(t.controller.getState()).toEqual({
      status: 'needs_reconnect',
      reason: 'permission_denied',
    });
    expect(t.memory.records.connection).toBeNull();
  });
});

describe('createNwcController resume', () => {
  const storedPending = (startedAtMs: number): NwcPendingRecord => ({
    appSecret: APP_SECRET_HEX,
    appPubkey: 'd'.repeat(64),
    state: STATE_HEX,
    relayUrls: [RELAY],
    startedAtMs,
  });

  it('listens again for a saved approval and keeps its original deadline', async () => {
    const t = setup({ initial: { pending: storedPending(CLOCK_START_MS - 100_000) } });

    await t.controller.resume();
    expect(t.controller.getState()).toEqual({ status: 'connecting' });
    expect(t.relay.subscribeInfoEvents).toHaveBeenCalledWith(
      expect.objectContaining({ appPubkey: 'd'.repeat(64), relayUrls: [RELAY] })
    );

    t.time.advance(NWC_APPROVAL_TIMEOUT_MS - 100_000 - 1);
    await flush();
    expect(t.controller.getState()).toEqual({ status: 'connecting' });

    t.time.advance(1);
    await flush();
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.controller.lastConnectFailure()).toBe('timed_out');
    expect(t.memory.records.pending).toBeNull();
  });

  it('times out a saved approval that is already past its deadline', async () => {
    const t = setup({
      initial: { pending: storedPending(CLOCK_START_MS - NWC_APPROVAL_TIMEOUT_MS) },
    });

    await t.controller.resume();

    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.controller.lastConnectFailure()).toBe('timed_out');
    expect(t.relay.subscribeInfoEvents).not.toHaveBeenCalled();
    expect(t.memory.records.pending).toBeNull();
  });

  it('applies the freshness check from the stored start time', async () => {
    const startedAtMs = CLOCK_START_MS - 120_000;
    const pending = storedPending(startedAtMs);
    const t = setup({ initial: { pending } });
    const staleCreatedAt = Math.floor((startedAtMs - NWC_APPROVAL_CLOCK_SKEW_MS) / 1000) - 1;
    const staleMs = staleCreatedAt * 1000;

    await t.controller.resume();
    expect(staleMs).toBeGreaterThan(CLOCK_START_MS - NWC_APPROVAL_FUTURE_LIMIT_MS);
    expect(staleMs).toBeLessThan(startedAtMs - NWC_APPROVAL_CLOCK_SKEW_MS);

    t.relay.emit(infoEvent([['p', pending.appPubkey]], { createdAt: staleCreatedAt }));
    await flush();
    expect(t.controller.getState()).toEqual({ status: 'connecting' });
    expect(t.createWalletClient).not.toHaveBeenCalled();

    const futureCreatedAt = Math.floor((CLOCK_START_MS + NWC_APPROVAL_FUTURE_LIMIT_MS) / 1000) + 1;
    t.relay.emit(infoEvent([['p', pending.appPubkey]], { createdAt: futureCreatedAt }));
    await flush();
    expect(t.controller.getState()).toEqual({ status: 'connecting' });

    t.relay.emit(
      infoEvent(
        [
          ['p', pending.appPubkey],
          ['encryption', 'nip44_v2'],
        ],
        { createdAt: Math.floor(startedAtMs / 1000) }
      )
    );
    settleConflictWindow(t.time);
    await flush();

    expect(t.controller.getState().status).toBe('connected');
    expect(t.memory.records.pending).toBeNull();
    expect(t.memory.records.connection?.secret).toBe(APP_SECRET_HEX);
  });
});

describe('createNwcController Alby Hub link', () => {
  it('opens my.albyhub.com/apps/new with public parameters and a state-only return page', async () => {
    const t = setup({ deps: { returnTo: 'https://podverse.fm/podcast/abc?tab=episodes' } });
    void t.controller.openAlbyHub();
    await flush();

    const pending = requirePending(t.memory.records);
    const href = openedUrl(t.openUrl);
    const url = new URL(href);
    expect(url.host).toBe('my.albyhub.com');
    expect(url.pathname).toBe('/apps/new');
    expect(url.searchParams.get('pubkey')).toBe(pending.appPubkey);
    expect(url.searchParams.get('name')).toBe('Podverse');
    expect(url.searchParams.get('request_methods')).toBe(
      'pay_invoice pay_keysend get_balance get_info'
    );
    expect(url.searchParams.get('request_methods')).not.toContain('make_invoice');
    expect(url.searchParams.get('request_methods')).not.toContain('list_transactions');
    expect(url.searchParams.get('relay')).toBe(RELAY);
    expect(url.searchParams.get('max_amount')).toBeNull();
    expect(url.searchParams.get('budget_renewal')).toBeNull();
    expect(href).not.toContain(APP_SECRET_HEX);
    expect(href).not.toContain('secret=');

    const returnTo = new URL(url.searchParams.get('return_to') ?? '');
    expect(returnTo.origin).toBe('https://podverse.fm');
    expect(returnTo.searchParams.get('nwc_state')).toBe(STATE_HEX);
    expect(returnTo.searchParams.get('tab')).toBe('episodes');
  });

  it('omits return_to when the app has no web return page', async () => {
    const t = setup();
    void t.controller.openAlbyHub();
    await flush();

    expect(new URL(openedUrl(t.openUrl)).searchParams.has('return_to')).toBe(false);
  });
});

describe('createNwcController paste', () => {
  it('returns invalid for a bad connection string without echoing it', async () => {
    const t = setup();
    await t.controller.getPaymentProvider();

    const result = await t.controller.connectWithUri('nope');

    expect(result).toEqual({ outcome: 'not_connected', reason: 'invalid' });
    expect(JSON.stringify(result)).not.toContain('nope');
    expect(t.controller.lastConnectFailure()).toBe('invalid');
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.createWalletClient).not.toHaveBeenCalled();
  });

  it('saves a pasted connection with its own relays after the wallet answers', async () => {
    const t = setup();

    await expect(t.controller.connectWithUri(PASTED_URI)).resolves.toEqual({
      outcome: 'connected',
    });
    expect(t.memory.records.connection).toEqual({
      walletPubkey: WALLET_PUBKEY,
      secret: PASTED_SECRET,
      relays: ['wss://relay.example/v1'],
      lud16: 'listener@example.com',
    });
    expect(t.memory.records.pending).toBeNull();
    expect(t.controller.getState().status).toBe('connected');
  });

  it('saves nothing when the pasted wallet has no supported encryption', async () => {
    const t = setup({
      getInfo: async () => {
        throw new Nip47UnsupportedEncryptionError('no compatible encryption', 'UNSUPPORTED');
      },
    });

    await expect(t.controller.connectWithUri(PASTED_URI)).resolves.toEqual({
      outcome: 'not_connected',
      reason: 'failed',
    });
    expect(t.controller.lastConnectFailure()).toBe('encryption_unsupported');
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.memory.records.connection).toBeNull();
  });

  it('shows the wallet alias and a shortened public key after paste', async () => {
    const t = setup({
      getInfo: async () => ({ ...FULL_INFO, alias: 'Pasted Node' }),
    });

    await expect(t.controller.connectWithUri(PASTED_URI)).resolves.toEqual({
      outcome: 'connected',
    });

    const state = t.controller.getState();
    expect(state).toMatchObject({
      status: 'connected',
      displayName: 'Pasted Node',
      address: 'listener@example.com',
    });
    expect(t.controller.connectedWalletPubkeyPreview()).toBe(
      `${WALLET_PUBKEY.slice(0, 8)}…${WALLET_PUBKEY.slice(-8)}`
    );
    expect(JSON.stringify(state)).not.toContain(PASTED_SECRET);
    expect(t.controller.connectedWalletPubkeyPreview()).not.toContain(PASTED_SECRET);
  });
});

describe('createNwcController saved connection', () => {
  it('reports credential_unreadable when the connection key cannot be read', async () => {
    const t = setup({ initial: { unreadable: true } });

    await expect(t.controller.getPaymentProvider()).resolves.toBeNull();
    expect(t.controller.getState()).toEqual({
      status: 'needs_reconnect',
      reason: 'credential_unreadable',
    });
  });

  it('updates the balance on refresh, skips a fresh focus read, and shares one in-flight read', async () => {
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const t = setup({
      initial: { connection: SAVED_CONNECTION, display: SAVED_DISPLAY },
      getBalance: async () => {
        calls += 1;
        if (calls === 1) {
          return { balance: 21_999 };
        }
        await gate;
        return { balance: 50_000_000 };
      },
    });

    await t.controller.getPaymentProvider();
    await flush();
    expect(t.controller.getState()).toMatchObject({
      status: 'connected',
      balance: { amount: 21, unit: 'sat' },
    });
    expect(calls).toBe(1);

    t.time.advance(10_000);
    await t.controller.refresh({ minAgeMs: 30_000 });
    expect(calls).toBe(1);

    const first = t.controller.refresh();
    const second = t.controller.refresh();
    await flush();
    expect(calls).toBe(2);
    release();
    await first;
    await second;

    expect(calls).toBe(2);
    expect(t.controller.getState()).toMatchObject({
      status: 'connected',
      balance: { amount: 50_000, unit: 'sat' },
    });
  });

  it('keeps the same state object when a refresh returns the cached values', async () => {
    const t = setup({ initial: { connection: SAVED_CONNECTION, display: SAVED_DISPLAY } });

    await t.controller.getPaymentProvider();
    const loaded = t.controller.getState();
    await flush();

    expect(loaded.status).toBe('connected');
    expect(t.controller.getState()).toBe(loaded);
  });

  it('moves to needs_reconnect when the wallet revoked the saved connection', async () => {
    const t = setup({
      initial: { connection: SAVED_CONNECTION, display: SAVED_DISPLAY },
      getInfo: async () => {
        throw new Nip47WalletError('Unauthorized', 'UNAUTHORIZED');
      },
    });

    await t.controller.getPaymentProvider();
    await flush();

    expect(t.controller.getState()).toEqual({ status: 'needs_reconnect', reason: 'revoked' });
  });

  it('stays connected when a refresh fails with a code that is not a reconnect', async () => {
    const t = setup({
      initial: { connection: SAVED_CONNECTION, display: SAVED_DISPLAY },
      getInfo: async () => {
        throw new Nip47WalletError('Something else', 'OTHER');
      },
    });

    await t.controller.getPaymentProvider();
    await flush();

    expect(t.controller.getState().status).toBe('connected');
  });

  it('disconnect removes everything stored and cancels an approval in flight', async () => {
    const t = setup({ initial: { connection: SAVED_CONNECTION, display: SAVED_DISPLAY } });
    await t.controller.getPaymentProvider();
    const result = t.controller.connect();
    await flush();

    await t.controller.disconnect();

    await expect(result).resolves.toEqual({ outcome: 'not_connected', reason: 'cancelled' });
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.memory.records).toEqual({ connection: null, pending: null, display: null });
    await expect(t.controller.getPaymentProvider()).resolves.toBeNull();
  });

  it('does not keep a pending secret when the write finishes after disconnect', async () => {
    const t = setup();
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered = (): void => undefined;
    const enteredGate = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const writePending = t.memory.store.writePending.bind(t.memory.store);
    t.memory.store.writePending = async (pending) => {
      entered();
      await gate;
      await writePending(pending);
    };

    const connecting = t.controller.connect();
    await enteredGate;
    await t.controller.disconnect();
    release();
    await expect(connecting).resolves.toEqual({ outcome: 'not_connected', reason: 'cancelled' });

    expect(t.memory.records).toEqual({ connection: null, pending: null, display: null });
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    await expect(t.controller.getPaymentProvider()).resolves.toBeNull();
  });

  it('keeps a newer connection when an older secret write finishes after it', async () => {
    let infoCalls = 0;
    let newerStarted = (): void => undefined;
    const newerStartedGate = new Promise<void>((resolve) => {
      newerStarted = resolve;
    });
    const t = setup({
      getInfo: async () => {
        infoCalls += 1;
        if (infoCalls === 2) {
          newerStarted();
        }
        return FULL_INFO;
      },
    });
    const newerSecret = 'c'.repeat(64);
    const newerUri = `nostr+walletconnect://${WALLET_PUBKEY}?relay=${encodeURIComponent(
      'wss://relay.example/v1'
    )}&secret=${newerSecret}`;
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered = (): void => undefined;
    const enteredGate = new Promise<void>((resolve) => {
      entered = resolve;
    });
    let gateNextWrite = true;
    const writeConnection = t.memory.store.writeConnection.bind(t.memory.store);
    t.memory.store.writeConnection = async (connection) => {
      if (gateNextWrite) {
        gateNextWrite = false;
        entered();
        await gate;
      }
      await writeConnection(connection);
    };

    const first = t.controller.connectWithUri(PASTED_URI);
    await enteredGate;
    await t.controller.disconnect();
    const second = t.controller.connectWithUri(newerUri);
    await newerStartedGate;
    release();
    await expect(second).resolves.toEqual({ outcome: 'connected' });
    await expect(first).resolves.toEqual({ outcome: 'not_connected', reason: 'cancelled' });

    expect(t.memory.records.connection?.secret).toBe(newerSecret);
    expect(t.memory.records.connection?.secret).not.toBe(PASTED_SECRET);
    expect(t.memory.records.display).toEqual(SAVED_DISPLAY);
    expect(t.memory.records.pending).toBeNull();
    expect(t.controller.getState()).toEqual({
      status: 'connected',
      displayName: null,
      capabilities: ['invoice', 'keysend'],
      balance: { amount: 21, unit: 'sat' },
      address: 'listener@example.com',
      publicKey: null,
    });
  });

  it('does not write a pending secret back after a newer attempt deleted it', async () => {
    const pending: NwcPendingRecord = {
      appSecret: APP_SECRET_HEX,
      appPubkey: 'd'.repeat(64),
      state: STATE_HEX,
      relayUrls: [RELAY],
      startedAtMs: CLOCK_START_MS,
    };
    let releaseInfo = (): void => undefined;
    const infoGate = new Promise<void>((resolve) => {
      releaseInfo = resolve;
    });
    let infoEntered = (): void => undefined;
    const infoEnteredGate = new Promise<void>((resolve) => {
      infoEntered = resolve;
    });
    const t = setup({
      initial: { connection: SAVED_CONNECTION, display: SAVED_DISPLAY, pending },
      getInfo: async () => {
        infoEntered();
        await infoGate;
        return FULL_INFO;
      },
    });
    let releaseClear = (): void => undefined;
    const clearGate = new Promise<void>((resolve) => {
      releaseClear = resolve;
    });
    let clearEntered = (): void => undefined;
    const clearEnteredGate = new Promise<void>((resolve) => {
      clearEntered = resolve;
    });
    let gateClear = true;
    const clear = t.memory.store.clear.bind(t.memory.store);
    t.memory.store.clear = async () => {
      if (gateClear) {
        gateClear = false;
        clearEntered();
        await clearGate;
      }
      await clear();
    };
    const writtenSecrets: string[] = [];
    const writePending = t.memory.store.writePending.bind(t.memory.store);
    t.memory.store.writePending = async (record) => {
      writtenSecrets.push(record.appSecret);
      await writePending(record);
    };

    const loading = t.controller.getPaymentProvider();
    await infoEnteredGate;
    await t.controller.resume();
    releaseInfo();
    await clearEnteredGate;
    t.time.advance(NWC_APPROVAL_TIMEOUT_MS);
    releaseClear();
    await flush();
    await loading;

    expect(writtenSecrets).not.toContain(APP_SECRET_HEX);
    expect(t.memory.records.pending).toBeNull();
    expect(t.memory.records.connection?.secret).toBe(PASTED_SECRET);
  });

  it('drops the in-memory wallet while a store write hangs', async () => {
    const t = setup();
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered = (): void => undefined;
    const enteredGate = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const writeConnection = t.memory.store.writeConnection.bind(t.memory.store);
    t.memory.store.writeConnection = async (connection) => {
      entered();
      await gate;
      await writeConnection(connection);
    };

    const saving = t.controller.connectWithUri(PASTED_URI);
    await enteredGate;
    const disconnecting = t.controller.disconnect();
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    await expect(t.controller.getPaymentProvider()).resolves.toBeNull();
    await disconnecting;
    release();
    await expect(saving).resolves.toEqual({ outcome: 'not_connected', reason: 'cancelled' });
    await flush();

    expect(t.memory.records).toEqual({ connection: null, pending: null, display: null });
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
  });

  it('keeps later store calls running after a write fails', async () => {
    const t = setup();
    let failed = false;
    const writeConnection = t.memory.store.writeConnection.bind(t.memory.store);
    t.memory.store.writeConnection = async (connection) => {
      if (!failed) {
        failed = true;
        throw new Error('store full');
      }
      await writeConnection(connection);
    };

    await expect(t.controller.connectWithUri(PASTED_URI)).resolves.toEqual({
      outcome: 'not_connected',
      reason: 'failed',
    });
    await expect(t.controller.connectWithUri(PASTED_URI)).resolves.toEqual({
      outcome: 'connected',
    });

    expect(t.memory.records.connection?.secret).toBe(PASTED_SECRET);
    expect(t.memory.records.display).toEqual(SAVED_DISPLAY);
  });

  it('reads a display with no connection as not set up and deletes the display', async () => {
    const pending: NwcPendingRecord = {
      appSecret: APP_SECRET_HEX,
      appPubkey: 'd'.repeat(64),
      state: STATE_HEX,
      relayUrls: [RELAY],
      startedAtMs: CLOCK_START_MS,
    };
    const t = setup({ initial: { display: SAVED_DISPLAY, pending } });

    await expect(t.controller.getPaymentProvider()).resolves.toBeNull();

    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.memory.records.connection).toBeNull();
    expect(t.memory.records.display).toBeNull();
    expect(t.memory.records.pending).toEqual(pending);
  });
});

describe('createNwcController account binding', () => {
  const OWNER_A = 'accountA';
  const OWNER_B = 'accountB';

  const ownedConnection = (accountIdText: string) => ({
    ...SAVED_CONNECTION,
    accountIdText,
  });

  it('returns a provider when the saved wallet belongs to the current account', async () => {
    const onOwnerMismatch = vi.fn();
    const t = setup({
      deps: { currentOwner: async () => OWNER_A, onOwnerMismatch },
    });

    await expect(t.controller.connectWithUri(PASTED_URI)).resolves.toEqual({
      outcome: 'connected',
    });
    expect(t.memory.records.connection).toMatchObject({ accountIdText: OWNER_A });

    await expect(t.controller.getPaymentProvider()).resolves.not.toBeNull();
    expect(t.memory.records.connection?.accountIdText).toBe(OWNER_A);
    expect(t.controller.getState().status).toBe('connected');
    expect(onOwnerMismatch).not.toHaveBeenCalled();
  });

  it('returns no provider and clears the store when the current account differs', async () => {
    const onOwnerMismatch = vi.fn();
    const t = setup({
      initial: {
        connection: ownedConnection(OWNER_A),
        display: SAVED_DISPLAY,
      },
      deps: { currentOwner: async () => OWNER_B, onOwnerMismatch },
    });

    await expect(t.controller.getPaymentProvider()).resolves.toBeNull();

    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.memory.records).toEqual({ connection: null, pending: null, display: null });
    expect(t.createWalletClient).not.toHaveBeenCalled();
    expect(onOwnerMismatch).toHaveBeenCalledTimes(1);
    expect(onOwnerMismatch).toHaveBeenCalledWith(NWC_WALLET_OWNER_MISMATCH_TRACE);
  });

  it('returns no provider and clears the store when no account is current', async () => {
    const onOwnerMismatch = vi.fn();
    const t = setup({
      initial: {
        connection: ownedConnection(OWNER_A),
        display: SAVED_DISPLAY,
      },
      deps: { currentOwner: async () => null, onOwnerMismatch },
    });

    await expect(t.controller.getPaymentProvider()).resolves.toBeNull();

    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.memory.records).toEqual({ connection: null, pending: null, display: null });
    expect(t.createWalletClient).not.toHaveBeenCalled();
    expect(onOwnerMismatch).not.toHaveBeenCalled();
  });

  it('does not set up a saved connection that has no account', async () => {
    const t = setup({
      initial: { connection: SAVED_CONNECTION, display: SAVED_DISPLAY },
      deps: { currentOwner: async () => OWNER_A },
    });

    await expect(t.controller.getPaymentProvider()).resolves.toBeNull();

    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.memory.records.connection).toBeNull();
    expect(t.memory.records.display).toBeNull();
    expect(t.createWalletClient).not.toHaveBeenCalled();
  });

  it('refuses to save when no account is signed in and stores nothing', async () => {
    const t = setup({ deps: { currentOwner: async () => null } });

    await expect(t.controller.connectWithUri(PASTED_URI)).resolves.toBe(
      NWC_SIGN_IN_REQUIRED_RESULT
    );
    await expect(t.controller.connect()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);
    await expect(t.controller.openAlbyHub()).resolves.toBe(NWC_SIGN_IN_REQUIRED_RESULT);

    expect(t.memory.records).toEqual({ connection: null, pending: null, display: null });
    expect(t.createWalletClient).not.toHaveBeenCalled();
    expect(t.openUrl).not.toHaveBeenCalled();
  });
});

describe('createNwcController approval hardening', () => {
  const OTHER_PUBKEY = 'c'.repeat(64);
  const DISTINCT_PUBKEY = `${'01234567'}${'c'.repeat(48)}89abcdef`;
  const RELAY_A = 'wss://a.example/v1';
  const RELAY_B = 'wss://b.example/v1';
  const RELAY_C = 'wss://c.example/v1';
  const RELAY_D = 'wss://d.example/v1';
  const RELAY_WS = 'ws://insecure.example/v1';

  const approvalTags = (appPubkey: string, relays: string[] = []): string[][] => [
    ['p', appPubkey],
    ['encryption', 'nip44_v2 nip04'],
    ...relays.map((relay) => ['relay', relay]),
  ];

  it('refuses a stale or far-future event and accepts the skew boundary', async () => {
    expect(NWC_APPROVAL_CLOCK_SKEW_MS).toBe(60_000);
    expect(NWC_APPROVAL_FUTURE_LIMIT_MS).toBe(600_000);
    expect(NWC_APPROVAL_CONFLICT_WINDOW_MS).toBe(3_000);

    const t = setup();
    const result = t.controller.connect();
    await flush();
    const pending = requirePending(t.memory.records);
    const tags = approvalTags(pending.appPubkey);
    const staleCreatedAt =
      Math.floor((pending.startedAtMs - NWC_APPROVAL_CLOCK_SKEW_MS) / 1000) - 1;
    const futureCreatedAt = Math.floor((CLOCK_START_MS + NWC_APPROVAL_FUTURE_LIMIT_MS) / 1000) + 1;
    const boundaryCreatedAt = Math.floor((pending.startedAtMs - NWC_APPROVAL_CLOCK_SKEW_MS) / 1000);

    t.relay.emit(infoEvent(tags, { createdAt: staleCreatedAt }));
    t.relay.emit(infoEvent(tags, { createdAt: futureCreatedAt }));
    await flush();
    expect(t.controller.getState()).toEqual({ status: 'connecting' });
    expect(t.createWalletClient).not.toHaveBeenCalled();

    t.relay.emit(infoEvent(tags, { createdAt: boundaryCreatedAt }));
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    expect(t.memory.records.pending).toBeNull();
  });

  it('accepts an event exactly ten minutes ahead', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();
    const pending = requirePending(t.memory.records);
    const createdAt = Math.floor((CLOCK_START_MS + NWC_APPROVAL_FUTURE_LIMIT_MS) / 1000);

    t.relay.emit(infoEvent(approvalTags(pending.appPubkey), { createdAt }));
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
  });

  it('refuses two wallet keys in the window and clears the pending record', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();
    const tags = approvalTags(requirePending(t.memory.records).appPubkey);

    t.relay.emit(infoEvent(tags));
    t.relay.emit(infoEvent(tags, { pubkey: OTHER_PUBKEY }));

    await expect(result).resolves.toEqual({ outcome: 'not_connected', reason: 'failed' });
    expect(t.controller.lastConnectFailure()).toBe('conflict');
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
    expect(t.memory.records.pending).toBeNull();
    expect(t.memory.records.connection).toBeNull();
    expect(t.createWalletClient).not.toHaveBeenCalled();

    settleConflictWindow(t.time);
    await flush();
    expect(t.createWalletClient).not.toHaveBeenCalled();
    expect(t.controller.getState()).toEqual({ status: 'not_set_up' });
  });

  it('connects when the same wallet key arrives twice', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();
    const tags = approvalTags(requirePending(t.memory.records).appPubkey);
    const first = infoEvent(tags);

    t.relay.emit(first);
    t.time.advance(2_000);
    t.relay.emit({ ...infoEvent(tags), id: 'a'.repeat(64) });
    t.time.advance(1_000);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    expect(t.createWalletClient).toHaveBeenCalledTimes(1);
    expect(t.createWalletClient).toHaveBeenCalledWith(
      expect.objectContaining({ walletPubkey: WALLET_PUBKEY, secret: APP_SECRET_HEX })
    );
    expect(t.memory.records.pending).toBeNull();
  });

  it('keeps three wss relays and drops ws and the rest', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();

    t.relay.emit(
      infoEvent(
        approvalTags(requirePending(t.memory.records).appPubkey, [
          RELAY_A,
          RELAY_A,
          RELAY_B,
          RELAY_C,
          RELAY_D,
          RELAY_WS,
          'http://nope.example/v1',
        ])
      )
    );
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    expect(t.createWalletClient).toHaveBeenCalledWith(
      expect.objectContaining({ relayUrls: [RELAY_A, RELAY_B, RELAY_C] })
    );
  });

  it('uses the listening relay when the event names no acceptable relay', async () => {
    const t = setup();
    const result = t.controller.connect();
    await flush();

    t.relay.emit(
      infoEvent(
        approvalTags(requirePending(t.memory.records).appPubkey, [
          RELAY_WS,
          'http://nope.example/v1',
          'not a url',
        ])
      )
    );
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    expect(t.createWalletClient).toHaveBeenCalledWith(
      expect.objectContaining({ relayUrls: [RELAY] })
    );
  });

  it('keeps a ws relay when insecure relays are allowed', async () => {
    const t = setup({ deps: { allowInsecureRelay: true } });
    const result = t.controller.connect();
    await flush();

    t.relay.emit(infoEvent(approvalTags(requirePending(t.memory.records).appPubkey, [RELAY_WS])));
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    expect(t.createWalletClient).toHaveBeenCalledWith(
      expect.objectContaining({ relayUrls: [RELAY_WS] })
    );
  });

  it('shows the alias, lightning address, and shortened wallet key', async () => {
    const t = setup({
      getInfo: async () => ({ ...FULL_INFO, alias: 'Listener Node' }),
    });
    const result = t.controller.connect();
    await flush();
    expect(t.controller.connectedWalletPubkeyPreview()).toBeNull();

    t.relay.emit(
      infoEvent(approvalTags(requirePending(t.memory.records).appPubkey), {
        pubkey: DISTINCT_PUBKEY,
      })
    );
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    const state = t.controller.getState();
    const preview = t.controller.connectedWalletPubkeyPreview();
    expect(state).toMatchObject({
      status: 'connected',
      displayName: 'Listener Node',
      address: 'listener@example.com',
    });
    expect(preview).toBe('01234567…89abcdef');
    expect(preview).not.toBe(DISTINCT_PUBKEY);
    expect(JSON.stringify(state)).not.toContain(APP_SECRET_HEX);
    expect(JSON.stringify(state)).not.toContain(DISTINCT_PUBKEY);
    expect(preview).not.toContain(APP_SECRET_HEX);
  });

  it('does not show an alias that contains the app secret', async () => {
    const t = setup({
      getInfo: async () => ({ ...FULL_INFO, alias: `node ${APP_SECRET_HEX}` }),
    });
    const result = t.controller.connect();
    await flush();

    t.relay.emit(infoEvent(approvalTags(requirePending(t.memory.records).appPubkey)));
    settleConflictWindow(t.time);

    await expect(result).resolves.toEqual({ outcome: 'connected' });
    const state = t.controller.getState();
    expect(state).toMatchObject({ status: 'connected', displayName: null });
    expect(JSON.stringify(state)).not.toContain(APP_SECRET_HEX);
    expect(t.controller.connectedWalletPubkeyPreview()).not.toContain(APP_SECRET_HEX);
  });
});

describe('nwcReconnectReason', () => {
  it.each([
    ['UNAUTHORIZED', 'revoked'],
    ['NOT_FOUND', 'revoked'],
    ['QUOTA_EXCEEDED', 'budget_exhausted'],
    ['RATE_LIMITED', 'budget_exhausted'],
    ['EXPIRED', 'expired'],
    ['RESTRICTED', 'permission_denied'],
    ['OTHER', null],
  ])('maps %s to %s', (code, reason) => {
    expect(nwcReconnectReason(code)).toBe(reason);
  });
});

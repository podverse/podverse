**Cursor model:** Opus 5.5 · **Reasoning:** high

# 10 — Shared boost rail and payment-method model

## Issue

[#786](https://github.com/podverse/podverse/issues/786). The commit subject includes `#786`. This
plan is not the NWC work, so it does not cite #770.

## Rows

R1, R4, R5, R6, R17, R18, R31, R33, R66, R67, R68, R69, R70, R71, R77, R82, R88, R94

## Runs after

none

## Files

packages/v4v-helpers/src/boostRails.ts
packages/v4v-helpers/src/boostRails.test.ts
packages/v4v-helpers/src/boostPaymentMethods.ts
packages/v4v-helpers/src/boostPaymentMethods.test.ts
packages/v4v-helpers/src/boostPaymentMethodSelection.ts
packages/v4v-helpers/src/boostPaymentMethodSelection.test.ts
packages/v4v-helpers/src/index.ts
packages/v4v-helpers/package.json

## Tests

Unit tests only (vitest, `environment: 'node'`, the package's existing config):

- `boostRails.test.ts`: rail keys, label and denomination keys, currency code, tab building with
  lightning merge, item pairing, tab resolution, effective recipients.
- `boostPaymentMethods.test.ts`: the registry per rail and surface, the display mapping for every
  state, the keysend warning, the state store.
- `boostPaymentMethodSelection.test.ts`: the pick rule, the chip row, the preference codec, and a
  fixture showing that later rails (PayPal, injected Ethereum, WalletConnect) fit the model.

No API integration test, Playwright spec, or Maestro flow: nothing a person sees changes in this
plan. Areas J and K add the end-to-end coverage when the forms call this module.

## Release scratchpad

none

## Goal

One framework-free module that both apps import to answer four questions the same way:

1. Which rails does this feed accept, as tabs? (moved out of the two apps)
2. Which payment methods can pay that rail on this surface?
3. What is each method's connection state, and what does the form show for it?
4. Which method pays when the form opens, and how is the listener's choice remembered?

Plus the adapter contract every method implements on each app. This plan builds the model and its
tests. It does not edit app files, `packages/v4v-btc-ln/**`, catalogs, or `sendManualBoost.ts`.

## Where the model lives

`@podverse/v4v-helpers` (tier 1 in `.llm/context/architecture.md`). Checked against
**architecture-tier-dependencies**:

- Both apps already depend on it (`apps/web/package.json` `"*"`, `apps/mobile/package.json`
  `file:../../packages/v4v-helpers`). Mobile's allow list in `.cursor/rules/mobile-react-native.mdc`
  already names it. No new package, build-order entry, Dockerfile change, or mobile install.
- Tier 1 imports nothing from another tier. Its `package.json` has no `dependencies`, and this plan
  keeps it that way: no `@podverse/helpers` (same tier), no `@podverse/v4v-btc-ln` (tier 4), no
  React, no DOM, no Node built-ins.
- Because `BoostPaymentProvider` lives in tier 4, the adapter type is generic over its payment
  provider: `BoostPaymentMethodAdapter<TProvider>`. A Lightning adapter is
  `BoostPaymentMethodAdapter<BoostPaymentProvider>`, written where `@podverse/v4v-btc-ln` may be
  imported (web, mobile, or `v4v-btc-ln` itself). This plan adds no alias for it.
- Value DTOs come from `@podverse/helpers`, which this package cannot import. Rail functions are
  typed structurally (`type`, `method`, and the recipients array), so `DTOChannelValue` and
  `DTOItemValue` (`packages/helpers/src/dtos/channel/channelValue.ts`,
  `packages/helpers/src/dtos/item/itemValue.ts`) satisfy them without an import.

`package.json` `version` stays unchanged. The exports are additive. Change only `description` to:
`"V4V payment-agnostic helpers: recipient splits and amounts, boost rail tabs, and the payment-method model"`.

Follow **avoid-type-assertions** (no `as`; narrow with guards) and **prefer-named-exports**.
NodeNext `.js` relative specifiers, as in the existing files.

## Module 1 — `boostRails.ts`

Moves the rail logic that `apps/web/src/components/Boost/hooks/useBoostSelection.ts`
(`getValueKey`, `mergeLightningChannelValues`, `mergeLightningItemValues`, `buildButtonTabs`,
`getSelectedValueCurrencyCode`) and `apps/mobile/src/components/boost/boostFormModel.ts`
(`KNOWN_VALUE_KEYS`, `boostValueKey`, `boostValueLabelKey`, `boostValueDenominationKey`, the two
merge functions, `buildBoostValueTabs`, `boostRecipientsForTab`'s replace rule,
`recipientTypesForTab`) each carry today. The app copies stay until areas J and K switch to this
module.

A **rail** is what the creator accepts. Its key is today's value key, so existing catalog keys
(`value.types.<key>.label`, `value.types.<key>.denomination`) keep working.

```ts
export const KNOWN_BOOST_RAIL_KEYS = [
  'lightning',
  'paypal_send',
  'patreon_send',
  'buymeacoffee_send',
] as const;
export type KnownBoostRailKey = (typeof KNOWN_BOOST_RAIL_KEYS)[number];
/** A later rail adds a key without a type change here. */
export type BoostRailKey = string;

export type BoostValueSource = { type: string; method: string };

/** `lightning` for every lightning method; `${type}_${method}` otherwise. */
export const boostRailKey = (value: BoostValueSource): BoostRailKey;
export const isKnownBoostRailKey = (key: string): key is KnownBoostRailKey;
/** `value.types.<key>.label`, or null for a key the catalog does not carry. */
export const boostRailLabelKey = (key: string): string | null;
/** `value.types.<key>.denomination`, or null for a key the catalog does not carry. */
export const boostRailDenominationKey = (key: string): string | null;
/** `btc` for `lightning`; null for every other rail. */
export const boostRailCurrencyCode = (key: string): string | null;

export type BoostChannelValueLike = BoostValueSource & {
  channel_value_recipients: readonly unknown[];
};
export type BoostItemValueLike = BoostValueSource & {
  item_value_recipients: readonly unknown[];
};

export type BoostRailTab<C extends BoostChannelValueLike, I extends BoostItemValueLike> = {
  key: BoostRailKey;
  /** The first channel value with this rail key. */
  channelValue: C;
  /** Every lightning value's recipients for `lightning`; the first value's recipients otherwise. */
  channelRecipients: C['channel_value_recipients'][number][];
  /** The first item value with the same rail key, or null. */
  itemValue: I | null;
  itemRecipients: I['item_value_recipients'][number][];
};

export const buildBoostRailTabs = <C extends BoostChannelValueLike, I extends BoostItemValueLike>(
  channelValues: readonly C[],
  itemValues: readonly I[]
): BoostRailTab<C, I>[];

/** The tab whose key matches, else the first tab, else null. */
export const resolveBoostRailTab = <T extends { key: string }>(
  tabs: readonly T[],
  selectedKey: string | null
): T | null;

/** Item recipients replace channel recipients entirely when the item has any. */
export const boostRailTabRecipients = <C extends BoostChannelValueLike, I extends BoostItemValueLike>(
  tab: BoostRailTab<C, I> | null
): (C['channel_value_recipients'][number] | I['item_value_recipients'][number])[];

/** The `type` of each effective recipient (`node`, `lnaddress`, …). */
export const boostRailTabRecipientTypes = <
  C extends BoostChannelValueLike & { channel_value_recipients: readonly { type: string }[] },
  I extends BoostItemValueLike & { item_value_recipients: readonly { type: string }[] },
>(
  tab: BoostRailTab<C, I> | null
): string[];
```

Behavior, matching both apps today:

- Tabs follow channel value order, one per rail key. Item values never add a tab.
- All channel `lightning` values collapse into one tab at the position of the first. Its
  `channelRecipients` concatenate every lightning value's recipients in order. Item lightning
  values collapse the same way into `itemRecipients`.
- A repeated non-lightning key keeps the first value and its recipients. Later duplicates drop.
- `itemValue` pairs only by matching rail key. When no item value matches, `itemValue` is null and
  `itemRecipients` is empty. The website's `?? itemValues[0]` fallback in `useBoostSelection.ts` is
  not carried over (see Decisions in the planning message): it could pair a PayPal tab with a
  lightning item value.
- Tabs carry recipients beside the DTO value instead of a merged DTO with `method: 'keysend'`. That
  keeps the functions free of assertions. Callers read `channelRecipients` and `itemRecipients`,
  not `channelValue.channel_value_recipients`, for a merged lightning tab.

## Module 2 — `boostPaymentMethods.ts`

A **payment method** is how this listener pays on one rail. The listener picks it. The feed picks
the rail.

### Surfaces and capabilities

```ts
export const BOOST_SURFACES = ['web', 'mobile'] as const;
export type BoostSurface = (typeof BOOST_SURFACES)[number];

/** Lightning: pays a BOLT11 invoice, sends a keysend. A later rail adds its own members. */
export const BOOST_PAYMENT_CAPABILITIES = ['invoice', 'keysend'] as const;
export type BoostPaymentCapability = (typeof BOOST_PAYMENT_CAPABILITIES)[number];
```

### Descriptor and registry

```ts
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
    surfaces: ['web', 'mobile'],
    capabilities: ['invoice', 'keysend'],
  },
];

export const isBoostPaymentMethodKey = (value: string): value is BoostPaymentMethodKey;
export const getBoostPaymentMethod = (key: string): BoostPaymentMethodDescriptor | null;

/** Methods for `rail` that run on `surface`, in list order. */
export const filterBoostPaymentMethods = <K extends string>(
  methods: readonly BoostPaymentMethodDescriptor<K>[],
  rail: string,
  surface: BoostSurface
): BoostPaymentMethodDescriptor<K>[];

/** `filterBoostPaymentMethods(BOOST_PAYMENT_METHODS, rail, surface)`. */
export const boostPaymentMethodsForRail = (
  rail: string,
  surface: BoostSurface
): BoostPaymentMethodDescriptor[];
```

Registry facts this plan fixes:

- Lightning is the only rail with methods (R82). `paypal_send`, `patreon_send`, and
  `buymeacoffee_send` return an empty list. The form shows those tabs with the
  **deferred-feature-placeholders** row (areas J and K).
- WebLN is `['web']` only (R17). Mobile's lightning list is `[nwc]`. The website's is
  `[webln, nwc]`, WebLN first, so a listener who already pays through a browser extension keeps
  that default.
- Alby Hub is not a method. It is a connect shortcut inside NWC (R79, area E). There is no `alby`
  key. Mobile's `ValueProviderKey 'alby'` in `apps/mobile/src/v4v/valueProviders.ts` is replaced
  by this registry in areas E and H.
- Label keys are named here and written by area L through areas J and K (see Notes).

### Connection state

```ts
export type BoostPaymentReconnectReason =
  | 'revoked' // the wallet removed or refused this connection (NWC UNAUTHORIZED, extension revoked)
  | 'expired' // the connection or login reached its expiry
  | 'budget_exhausted' // the wallet budget for this connection is spent (NWC QUOTA_EXCEEDED)
  | 'permission_denied' // the listener declined, or the wallet is locked (WebLN enable rejected)
  | 'credential_unreadable'; // the device could not read what this method stored

export type BoostPaymentMethodErrorCode = 'unreachable' | 'timed_out' | 'unknown';

export type BoostPaymentBalance = { amount: number; unit: string };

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
    }
  | { status: 'needs_reconnect'; reason: BoostPaymentReconnectReason }
  | { status: 'error'; code: BoostPaymentMethodErrorCode };

export const BOOST_PAYMENT_STATE_CHECKING: BoostPaymentMethodState;
export const BOOST_PAYMENT_STATE_UNAVAILABLE_HERE: BoostPaymentMethodState;
export const BOOST_PAYMENT_STATE_NOT_SET_UP: BoostPaymentMethodState;
export const BOOST_PAYMENT_STATE_CONNECTING: BoostPaymentMethodState;
```

Meaning of each state. Put the first two sentences of each line in the type's JSDoc.

| Status | Meaning |
| --- | --- |
| `checking` | The adapter has not finished reading what this device stored. Not a decided value. |
| `unavailable_here` | Listed for this surface, but this runtime cannot set it up at all. No action. |
| `not_set_up` | Nothing stored for this method. Setup can start. |
| `connecting` | A connect is in flight. |
| `connected` | Ready to pay. `capabilities` is what this connection offers, which may be fewer than the descriptor's. `balance` is in whole units (`unit: 'sat'` for lightning; adapters floor msat). `address` is a Lightning Address when the wallet shares one. Either may be null. |
| `needs_reconnect` | Was set up; the listener must act in the wallet or set up again. `reason` says why. |
| `error` | The adapter could not learn the state (relay or wallet unreachable, timed out). |

`checking` is a seventh state beyond R67's list. It exists because mobile reads Secure Store
asynchronously and the website reads storage after hydration. Without it the first frame would say
"Not connected" with a Set up button for a listener who is connected (**mobile-pending-content-spinner**,
and **mobile-anonymous-vs-account-features** § `authenticated` arrives before the account does).

No state, result, or error message carries a connection secret or connection string (R44, area E).
`displayName` and `address` are display-safe values only.

The four no-payload constants are frozen singletons so a store can return the same reference for
an unchanged state.

### Adapter contract

```ts
export type BoostPaymentConnectFailureReason =
  | 'cancelled' // the listener declined or closed the wallet
  | 'timed_out' // the wallet never answered in time
  | 'invalid' // the returned or pasted connection did not parse
  | 'unavailable' // nothing on this device can complete the connect (no extension, no wallet app)
  | 'failed';

export type BoostPaymentConnectResult =
  | { outcome: 'connected' }
  | { outcome: 'not_connected'; reason: BoostPaymentConnectFailureReason }
  | { outcome: 'in_flight' };

export type BoostPaymentMethodAdapter<TProvider, K extends string = BoostPaymentMethodKey> = {
  readonly descriptor: BoostPaymentMethodDescriptor<K>;
  getState: () => BoostPaymentMethodState;
  subscribe: (listener: () => void) => () => void;
  connect: () => Promise<BoostPaymentConnectResult>;
  disconnect: () => Promise<void>;
  getPaymentProvider: () => Promise<TProvider | null>;
};
```

The contract, written as JSDoc on each member:

- `getState` is synchronous and returns the same object until the state changes, so
  `useSyncExternalStore` can read it directly. A new object for an unchanged state loops React.
- `subscribe` calls the listener after every state change and returns an unsubscribe function.
- `connect` starts the method's one primary connect action (WebLN `enable`; the NWC wallet link).
  While a connect is in flight, a second call resolves `{ outcome: 'in_flight' }` and does nothing
  else (R89). The state is `connecting` while in flight. `connect` never rejects; a thrown error
  resolves `{ outcome: 'not_connected', reason: 'failed' }`.
- Method-specific connect paths are extra members on that adapter's own type, not on this
  contract. Area E names NWC's paste or scan path and the Alby Hub link, for example
  `BoostPaymentMethodAdapter<BoostPaymentProvider> & { connectWithUri: (uri: string) => Promise<BoostPaymentConnectResult> }`.
  The form and the chip row use only the shared members.
- `disconnect` removes everything this method stored on this device and moves the state to
  `not_set_up`. It is safe to call in any state and never rejects. Session clear (area E) calls it
  for every method.
- `getPaymentProvider` resolves the rail's payment provider when the method can pay right now,
  after any just-in-time step the method needs (for example WebLN `enable`). It resolves null
  otherwise, and may move the state to `needs_reconnect` when it learns the connection was
  revoked. It does not throw for "not connected". The provider it returns fails each payment the
  way `BoostPaymentProvider` does today.
- Service-specific behavior stays inside the adapter: reconnect, budgets, revoked connections,
  expired logins. It reports them through `needs_reconnect`, and every form renders that the same
  way.

Each rail has its own send function that takes that rail's provider. Lightning's is
`sendManualBoost` in `@podverse/v4v-btc-ln`, which stays Lightning-only (R94). A later rail adds
its own send function and provider type. Nothing in this module branches on the rail to pay.
State that in the adapter type's JSDoc in one sentence.

### State store

A small framework-free store both apps' adapters use, so the reference rule above holds
everywhere:

```ts
export type BoostPaymentMethodStateStore = {
  getState: () => BoostPaymentMethodState;
  subscribe: (listener: () => void) => () => void;
  setState: (next: BoostPaymentMethodState) => void;
};

export const createBoostPaymentMethodStateStore = (
  initial: BoostPaymentMethodState
): BoostPaymentMethodStateStore;
```

`setState` with the same reference as the current state does not notify. Listeners are called in
subscription order. A listener that unsubscribes during notification does not break the loop
(iterate over a copy).

### Display

```ts
export type BoostPaymentMethodTone =
  'connected' | 'not_connected' | 'reconnect' | 'pending' | 'unavailable';
export type BoostPaymentMethodAction = 'set_up' | 'reconnect' | null;
export type BoostPaymentMethodDisplay = {
  tone: BoostPaymentMethodTone;
  action: BoostPaymentMethodAction;
  canPay: boolean;
};

export const boostPaymentMethodDisplay = (
  state: BoostPaymentMethodState
): BoostPaymentMethodDisplay;
```

| Status | `tone` | `action` | `canPay` |
| --- | --- | --- | --- |
| `checking` | `pending` | null | false |
| `connecting` | `pending` | null | false |
| `unavailable_here` | `unavailable` | null | false |
| `not_set_up` | `not_connected` | `set_up` | false |
| `error` | `not_connected` | `set_up` | false |
| `needs_reconnect` | `reconnect` | `reconnect` | false |
| `connected` | `connected` | null | true |

The request names three visible statuses: green "Connected", "Not connected", and "Reconnect"
(R13, R72). `error` shows as "Not connected" with Set up. The setup surface (areas G and H) shows
the error detail and its retry. `pending` shows a spinner, not a label from that set. `canPay` does
not include `LOCAL_BOOST_SKIP_PAYMENT`; the form ORs the skip switch in (R75, areas J and K).

### Keysend warning

```ts
/** True when a connected wallet cannot keysend and a recipient is a node (`node` type). */
export const lightningKeysendWarningApplies = (input: {
  state: BoostPaymentMethodState;
  recipientTypes: readonly string[];
}): boolean;
```

The same rule on both forms for R86. Area I decides what a keysend-less send does; areas J and K
show the warning before Submit when this is true.

## Module 3 — `boostPaymentMethodSelection.ts`

### The pick rule (R69)

```ts
export const pickBoostPaymentMethod = <K extends string>(input: {
  /** Methods for one rail on this surface, in list order. */
  options: readonly K[];
  stateOf: (key: K) => BoostPaymentMethodState;
  /** The listener's remembered choice for this rail, from the preference store. */
  preferredKey: string | null;
}): K | null;
```

In order:

1. Drop options whose state is `unavailable_here`.
2. If `preferredKey` is still an option, pick it, whatever its state. The listener chose it; the
   form shows its Set up or Reconnect button.
3. Else pick the first option whose state is `connected`.
4. Else pick the first option.
5. Else null. The rail has no method here; the form shows the placeholder row.

### The chip row

```ts
export type BoostPaymentMethodChip<K extends string = BoostPaymentMethodKey> = {
  key: K;
  labelKey: string;
  state: BoostPaymentMethodState;
  display: BoostPaymentMethodDisplay;
};

export const buildBoostPaymentMethodRow = <K extends string>(input: {
  methods: readonly BoostPaymentMethodDescriptor<K>[];
  stateOf: (key: K) => BoostPaymentMethodState;
  preferredKey: string | null;
}): {
  chips: BoostPaymentMethodChip<K>[];
  selectedKey: K | null;
  selected: BoostPaymentMethodChip<K> | null;
};
```

`methods` is already filtered for the rail and surface (`boostPaymentMethodsForRail`). Chips keep
list order and leave out `unavailable_here` methods. A boost screen shows the options that can be
used here (R9). `selectedKey` comes from `pickBoostPaymentMethod`. Both forms build their chip row
from this one call, so web and mobile choose the same method for the same states (R16).

### The remembered choice (R6, R69)

One device-local value per rail: the method the listener last selected, written when they tap a
chip and when they choose "set as default" on the setup surface. Nothing goes to the server (R80).
Area E clears it at session end with the wallet connections.

```ts
/** Rail key → method key. */
export type BoostPaymentMethodPreferences = Readonly<Record<string, string>>;

/** Tolerant: null, bad JSON, a non-object, or an array is `{}`. Keeps only string entries whose key
 * and value match `/^[a-z0-9_]{1,64}$/`. */
export const parseBoostPaymentMethodPreferences = (raw: string | null): BoostPaymentMethodPreferences;
export const serializeBoostPaymentMethodPreferences = (prefs: BoostPaymentMethodPreferences): string;
export const preferredBoostPaymentMethodKey = (
  prefs: BoostPaymentMethodPreferences,
  rail: string
): string | null;
/** Returns a new object; never mutates `prefs`. */
export const withPreferredBoostPaymentMethod = (
  prefs: BoostPaymentMethodPreferences,
  rail: string,
  methodKey: string
): BoostPaymentMethodPreferences;
```

The key pattern also keeps `__proto__` and similar keys out. Build the parsed object from filtered
`Object.entries`, after a type guard on the `JSON.parse` result, with no assertion. An unknown method
key survives parsing; the pick rule ignores a key that is not an option. Storage location and key
name belong to the app plans (see Notes).

## Later rails fit without form changes (R4, R5, R88)

The planner does not build these. The model expresses each one:

| Later method | Descriptor | Connect and state | Provider and send |
| --- | --- | --- | --- |
| PayPal checkout | `key: 'paypal_checkout'`, `rail: 'paypal_send'`, `surfaces: ['web', 'mobile']`, `capabilities: []` plus a later PayPal capability | `connect()` runs the redirect or checkout and resolves when the app is back; `connecting` while away; an expired login is `needs_reconnect` `expired`. Server credentials stay behind our API, called from the adapter. | A PayPal provider type in a later package, paid by a PayPal send function, not `sendManualBoost`. |
| Injected Ethereum wallet (web) | `key: 'ethereum_injected'`, `rail` the stablecoin rail key, `surfaces: ['web']` | No injected wallet is `not_set_up` (or `unavailable_here` where none can exist); the account picker is `connect()`; a locked or switched-away wallet is `needs_reconnect` `permission_denied`. | An Ethereum transfer provider and its own send function. |
| WalletConnect (mobile) | `key: 'walletconnect'`, same rail, `surfaces: ['mobile']` | The pairing deep link is `connect()`; an expired session is `needs_reconnect` `expired`. | Same Ethereum provider type as the web wallet. |

What changes for a later rail: a rail key (and its catalog label), its descriptors in
`BOOST_PAYMENT_METHODS` with new keys in `BOOST_PAYMENT_METHOD_KEYS`, capability members, its
adapters on each app, and its send function. The chip row, pick rule, display mapping, and
preference store do not change. A new reconnect reason or error code is an additive union member;
exhaustive switches in the forms then fail to compile until they handle it, which is intended.
Whether MetaBoost accepts a non-BTC currency is its own decision (`isPodverseMetaBoostCurrencySupported`
in `@podverse/v4v-metaboost`); `boostRailCurrencyCode` returns null for those rails until then.

The selection test proves this with a fixture list of those three descriptors (generic `K`, not
added to the registry) run through `filterBoostPaymentMethods`, `pickBoostPaymentMethod`, and
`buildBoostPaymentMethodRow`, and with a typed fixture adapter
`BoostPaymentMethodAdapter<{ createOrder: () => Promise<string> }, 'paypal_checkout'>` that
compiles.

## `index.ts`

Append, keeping the existing three lines first:

```ts
export * from './boostRails.js';
export * from './boostPaymentMethods.js';
export * from './boostPaymentMethodSelection.js';
```

## Test cases

`boostRails.test.ts`:

- `boostRailKey`: lightning ignores `method`; others are `type_method`.
- Label and denomination keys for the four known rails; null for an unknown key.
  `boostRailCurrencyCode('lightning')` is `btc`; `paypal_send` is null.
- Two channel lightning values become one tab at the first one's position, with both recipient
  lists in order; a PayPal value between them keeps its place after.
- A repeated `paypal_send` keeps the first value and its recipients.
- Item lightning values merge into `itemRecipients`; an item value pairs by key.
- A channel PayPal tab with only an item lightning value has `itemValue: null`.
- No channel values gives no tabs, even with item values.
- `resolveBoostRailTab`: matching key, unknown key falls back to the first, empty list is null.
- `boostRailTabRecipients` uses item recipients when non-empty, channel recipients otherwise;
  `boostRailTabRecipientTypes` follows the same source.

`boostPaymentMethods.test.ts`:

- `boostPaymentMethodsForRail('lightning', 'mobile')` keys are `['nwc']`; `'web'` is
  `['webln', 'nwc']`; `paypal_send` on either surface is empty.
- `boostPaymentMethodDisplay` over every row of the display table (`it.each`).
- `lightningKeysendWarningApplies`: connected without keysend and a `node` recipient is true;
  with keysend, only `lnaddress` recipients, or not connected is false.
- State store: same reference until `setState`; `setState` with the current reference does not
  notify; unsubscribe stops calls; a listener that unsubscribes during notify does not skip the next
  listener.

`boostPaymentMethodSelection.test.ts`:

- Pick: a remembered method wins while `not_set_up`; a remembered method that is
  `unavailable_here` is skipped; no remembered method picks the first connected; none connected
  picks the first; a remembered key that is not an option is ignored; no options is null.
- Row: an `unavailable_here` method has no chip; chips keep list order; `selected` matches
  `selectedKey`.
- Preferences: null, bad JSON, an array, a number, and non-string values parse to `{}`; a key
  outside the pattern (including `__proto__`) is dropped; parse after serialize returns the same
  value; `withPreferredBoostPaymentMethod` leaves the input unchanged.
- Later rails fixture (above).

Keep tests at behavior level (**unit-test-design-no-overgranularity**).

## Verification (implementer)

From the repo root:

```bash
npm run test -w packages/v4v-helpers
npm run type-check -w packages/v4v-helpers
npm run build -w packages/v4v-helpers
```

`build` runs the package lint. No app file changes, so web and mobile checks are not needed here.

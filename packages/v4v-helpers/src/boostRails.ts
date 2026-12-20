/**
 * Boost rails: what a creator accepts, read from a feed's channel and item values. A rail key is
 * the value key the catalog already uses (`value.types.<key>.label`).
 */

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

const LIGHTNING_RAIL_KEY = 'lightning';

/** `lightning` for every lightning method; `${type}_${method}` otherwise. */
export const boostRailKey = (value: BoostValueSource): BoostRailKey =>
  value.type === LIGHTNING_RAIL_KEY ? LIGHTNING_RAIL_KEY : `${value.type}_${value.method}`;

export const isKnownBoostRailKey = (key: string): key is KnownBoostRailKey =>
  KNOWN_BOOST_RAIL_KEYS.some((known) => known === key);

/** Catalog label key for a known rail, or null for a key the catalog does not carry. */
export const boostRailLabelKey = (key: string): string | null => {
  if (!isKnownBoostRailKey(key)) {
    return null;
  }
  if (key === 'paypal_send') {
    return 'misc.paypal';
  }
  return `value.types.${key}.label`;
};

/**
 * Chip label for one payment service. Lightning uses the wallet name on that surface.
 * Other rails keep the rail label.
 */
export const boostRailServiceLabelKey = (key: string, surface: 'web' | 'mobile'): string | null => {
  if (key === LIGHTNING_RAIL_KEY) {
    return surface === 'web'
      ? 'value.payment_methods.webln.label'
      : 'value.payment_methods.nwc.label';
  }
  return boostRailLabelKey(key);
};

/** Catalog denomination key for a known rail, or null for a key the catalog does not carry. */
export const boostRailDenominationKey = (key: string): string | null => {
  if (!isKnownBoostRailKey(key)) {
    return null;
  }
  if (key === 'paypal_send' || key === 'patreon_send') {
    return 'value.types.buymeacoffee_send.denomination';
  }
  return `value.types.${key}.denomination`;
};

/** `btc` for `lightning`; null for every other rail. */
export const boostRailCurrencyCode = (key: string): string | null =>
  key === LIGHTNING_RAIL_KEY ? 'btc' : null;

export type BoostChannelValueLike = BoostValueSource & {
  channel_value_recipients: readonly unknown[];
};
export type BoostItemValueLike = BoostValueSource & {
  item_value_recipients: readonly unknown[];
};

type ChannelRecipientOf<C extends BoostChannelValueLike> = C['channel_value_recipients'][number];
type ItemRecipientOf<I extends BoostItemValueLike> = I['item_value_recipients'][number];

export type BoostRailTab<C extends BoostChannelValueLike, I extends BoostItemValueLike> = {
  key: BoostRailKey;
  /** The first channel value with this rail key. */
  channelValue: C;
  /** Every lightning value's recipients for `lightning`; the first value's recipients otherwise. */
  channelRecipients: ChannelRecipientOf<C>[];
  /** The first item value with the same rail key, or null. */
  itemValue: I | null;
  itemRecipients: ItemRecipientOf<I>[];
};

const lightningChannelRecipients = <C extends BoostChannelValueLike>(
  channelValues: readonly C[]
): ChannelRecipientOf<C>[] =>
  channelValues
    .filter((value) => value.type === LIGHTNING_RAIL_KEY)
    .flatMap((value): ChannelRecipientOf<C>[] => [...value.channel_value_recipients]);

const lightningItemRecipients = <I extends BoostItemValueLike>(
  itemValues: readonly I[]
): ItemRecipientOf<I>[] =>
  itemValues
    .filter((value) => value.type === LIGHTNING_RAIL_KEY)
    .flatMap((value): ItemRecipientOf<I>[] => [...value.item_value_recipients]);

/**
 * One tab per rail key, in channel value order. Item values never add a tab. Every lightning value
 * collapses into one tab at the first one's position, carrying all lightning recipients in order;
 * a repeated non-lightning key keeps the first value. An item value pairs only by matching rail key.
 * Read a merged lightning tab's recipients from `channelRecipients` and `itemRecipients`, not from
 * the value objects.
 */
export const buildBoostRailTabs = <C extends BoostChannelValueLike, I extends BoostItemValueLike>(
  channelValues: readonly C[],
  itemValues: readonly I[]
): BoostRailTab<C, I>[] => {
  const seen = new Set<string>();
  const tabs: BoostRailTab<C, I>[] = [];
  for (const channelValue of channelValues) {
    const key = boostRailKey(channelValue);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const itemValue = itemValues.find((value) => boostRailKey(value) === key) ?? null;
    const isLightning = key === LIGHTNING_RAIL_KEY;
    const channelRecipients: ChannelRecipientOf<C>[] = isLightning
      ? lightningChannelRecipients(channelValues)
      : [...channelValue.channel_value_recipients];
    let itemRecipients: ItemRecipientOf<I>[] = [];
    if (isLightning) {
      itemRecipients = lightningItemRecipients(itemValues);
    } else if (itemValue !== null) {
      itemRecipients = [...itemValue.item_value_recipients];
    }
    tabs.push({ key, channelValue, channelRecipients, itemValue, itemRecipients });
  }
  return tabs;
};

/** The tab whose key matches, else the first tab, else null. */
export const resolveBoostRailTab = <T extends { key: string }>(
  tabs: readonly T[],
  selectedKey: string | null
): T | null => {
  if (selectedKey !== null) {
    const match = tabs.find((tab) => tab.key === selectedKey);
    if (match !== undefined) {
      return match;
    }
  }
  return tabs[0] ?? null;
};

/** Item recipients replace channel recipients entirely when the item has any. */
export const boostRailTabRecipients = <
  C extends BoostChannelValueLike,
  I extends BoostItemValueLike,
>(
  tab: BoostRailTab<C, I> | null
): (ChannelRecipientOf<C> | ItemRecipientOf<I>)[] => {
  if (tab === null) {
    return [];
  }
  if (tab.itemRecipients.length > 0) {
    return [...tab.itemRecipients];
  }
  return [...tab.channelRecipients];
};

/** The `type` of each effective recipient (`node`, `lnaddress`, …). */
export const boostRailTabRecipientTypes = <
  C extends BoostChannelValueLike & { channel_value_recipients: readonly { type: string }[] },
  I extends BoostItemValueLike & { item_value_recipients: readonly { type: string }[] },
>(
  tab: BoostRailTab<C, I> | null
): string[] => boostRailTabRecipients(tab).map((recipient) => recipient.type);

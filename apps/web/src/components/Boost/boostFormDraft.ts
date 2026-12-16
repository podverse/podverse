export const BOOST_FORM_DRAFT_KEY = 'podverse.boost.form_draft';

export type BoostFormDraft = {
  channelIdText: string;
  itemIdText: string | null;
  creatorAmount: number;
  appAmount: number;
  senderName: string;
  message: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Null for null, empty, bad JSON, an array, or a value that is not the draft shape. */
export const parseBoostFormDraft = (raw: string | null): BoostFormDraft | null => {
  if (raw === null || raw === '') {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) {
    return null;
  }
  const channelIdText = parsed.channelIdText;
  const itemIdText = parsed.itemIdText;
  const creatorAmount = parsed.creatorAmount;
  const appAmount = parsed.appAmount;
  const senderName = parsed.senderName;
  const message = parsed.message;
  if (typeof channelIdText !== 'string') {
    return null;
  }
  if (itemIdText !== null && typeof itemIdText !== 'string') {
    return null;
  }
  if (!isFiniteNumber(creatorAmount) || !isFiniteNumber(appAmount)) {
    return null;
  }
  if (typeof senderName !== 'string' || typeof message !== 'string') {
    return null;
  }
  return {
    channelIdText,
    itemIdText,
    creatorAmount,
    appAmount,
    senderName,
    message,
  };
};

export const serializeBoostFormDraft = (draft: BoostFormDraft): string =>
  JSON.stringify({
    channelIdText: draft.channelIdText,
    itemIdText: draft.itemIdText,
    creatorAmount: draft.creatorAmount,
    appAmount: draft.appAmount,
    senderName: draft.senderName,
    message: draft.message,
  });

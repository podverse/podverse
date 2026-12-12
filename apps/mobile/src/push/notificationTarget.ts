import { MOBILE_HOME_TAB_PATH, resolveNotificationDestinationFromPayload } from '@podverse/helpers';

export const HOME_FALLBACK_PATH = MOBILE_HOME_TAB_PATH;

const asNonEmptyString = (value: unknown): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

/**
 * Extract a routable path from a notification data payload. Prefers a Home-stack path
 * (`/home/podcast/:channel/episode/:item`) when the payload names a channel and item.
 */
export const extractNotificationTargetPath = (
  data: Record<string, unknown> | null | undefined
): string | null => {
  if (data === null || data === undefined) {
    return null;
  }

  const explicitUrl = asNonEmptyString(data.url);
  if (explicitUrl !== null) {
    return explicitUrl;
  }

  const destination = resolveNotificationDestinationFromPayload(data);
  if (destination.kind === 'home') {
    return null;
  }
  return destination.mobileStackPath ?? destination.webPath;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const isEnvelopeKey = (key: string): boolean => {
  return key === 'aps' || key.startsWith('gcm.') || key.startsWith('google.');
};

const stringFields = (value: unknown): Record<string, string> => {
  if (!isRecord(value)) {
    return {};
  }
  const fields: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isEnvelopeKey(key)) {
      continue;
    }
    const text = asNonEmptyString(entry);
    if (text !== null) {
      fields[key] = text;
    }
  }
  return fields;
};

/**
 * Ids a tap can route on. A remote iOS notification leaves content data empty and puts the
 * ids on the push trigger payload. Android puts them on content data and on the Firebase
 * message data. A key already set on the content wins.
 */
export const notificationResponseData = (
  contentData: Record<string, unknown> | null | undefined,
  trigger: unknown
): Record<string, string> => {
  const content = stringFields(contentData);
  if (!isRecord(trigger) || trigger.type !== 'push') {
    return content;
  }
  const remoteMessage = isRecord(trigger.remoteMessage) ? trigger.remoteMessage : null;
  const remoteData = remoteMessage === null ? {} : stringFields(remoteMessage.data);
  return {
    ...stringFields(trigger.payload),
    ...remoteData,
    ...content,
  };
};

export type NotificationReadTarget = { itemIdText: string; type: string };

/** The push's item and type, used to mark its inbox row read. Null when either is missing. */
export const extractNotificationReadTarget = (
  data: Record<string, unknown> | null | undefined
): NotificationReadTarget | null => {
  if (data === null || data === undefined) {
    return null;
  }

  const itemIdText = asNonEmptyString(data.itemIdText);
  const type = asNonEmptyString(data.type);
  if (itemIdText === null || type === null) {
    return null;
  }

  return { itemIdText, type };
};

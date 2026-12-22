import { getOwnPropertyValue, isPlainObject } from '@podverse/helpers';

type RateLimitFields = {
  tooManyRequests?: boolean;
  minutesRemaining?: number;
  retry_after_seconds?: number;
};

type RateLimitData = RateLimitFields | Blob;

type RateLimitAlertOptions = {
  onMessage?: (message: string) => void;
  suppressAlert?: boolean;
};

function readStatus(error: unknown): number | undefined {
  const responseStatus = getOwnPropertyValue(getOwnPropertyValue(error, 'response'), 'status');
  if (typeof responseStatus === 'number') {
    return responseStatus;
  }
  const status = getOwnPropertyValue(error, 'status');
  if (typeof status === 'number') {
    return status;
  }
  const code = getOwnPropertyValue(error, 'code');
  return typeof code === 'number' ? code : undefined;
}

function readRateLimitData(value: unknown): RateLimitData | undefined {
  if (value instanceof Blob) {
    return value;
  }
  if (!isPlainObject(value)) {
    return undefined;
  }
  const data: RateLimitFields = {};
  if (typeof value.tooManyRequests === 'boolean') {
    data.tooManyRequests = value.tooManyRequests;
  }
  if (typeof value.minutesRemaining === 'number') {
    data.minutesRemaining = value.minutesRemaining;
  }
  if (typeof value.retry_after_seconds === 'number') {
    data.retry_after_seconds = value.retry_after_seconds;
  }
  return data;
}

function readErrorData(error: unknown): RateLimitData | undefined {
  const responseData = readRateLimitData(
    getOwnPropertyValue(getOwnPropertyValue(error, 'response'), 'data')
  );
  if (responseData !== undefined) {
    return responseData;
  }
  const data = readRateLimitData(getOwnPropertyValue(error, 'data'));
  if (data !== undefined) {
    return data;
  }
  return readRateLimitData(getOwnPropertyValue(error, 'body'));
}

function parseRateLimitJson(text: string): RateLimitFields | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    const data = readRateLimitData(parsed);
    return data instanceof Blob ? undefined : data;
  } catch {
    return undefined;
  }
}

export async function handleRateLimitAlert(
  error: unknown,
  _locale?: string,
  tMisc?: (key: string, values?: Record<string, string | number>) => string,
  options?: RateLimitAlertOptions
): Promise<boolean> {
  const status = readStatus(error);
  let data = readErrorData(error);

  // If data is a Blob (can happen with responseType: 'blob'), convert to JSON
  if (status === 429 && data instanceof Blob) {
    try {
      const blobText = await data.text();
      const parsed = parseRateLimitJson(blobText);
      if (parsed === undefined) {
        console.error('[handleRateLimitAlert] Failed to parse blob error response:', blobText);
        return false;
      }
      data = parsed;
    } catch (parseError) {
      // If parsing fails, can't handle rate limit
      console.error('[handleRateLimitAlert] Failed to parse blob error response:', parseError);
      return false;
    }
  }

  // After potential blob conversion, data should not be a Blob
  const rateLimitData = data instanceof Blob ? undefined : data;
  if (status === 429) {
    const minutesRemaining = rateLimitData?.minutesRemaining;
    const retryAfterSeconds = rateLimitData?.retry_after_seconds;
    const fallbackMinutes = typeof retryAfterSeconds === 'number' ? retryAfterSeconds / 60 : null;
    const rateLimitMinutes =
      typeof minutesRemaining === 'number' ? minutesRemaining : fallbackMinutes;
    const isRateLimit = rateLimitData?.tooManyRequests || typeof rateLimitMinutes === 'number';
    if (!isRateLimit) {
      return false;
    }
    const normalizedMinutes =
      typeof rateLimitMinutes === 'number' ? Math.max(1, Math.ceil(rateLimitMinutes)) : null;
    if (normalizedMinutes === null || isNaN(normalizedMinutes) || normalizedMinutes < 1) {
      const genericMessage = tMisc
        ? tMisc('rate_limit.generic')
        : 'Rate limited: please try again later.';
      options?.onMessage?.(genericMessage);
      if (!options?.suppressAlert) {
        alert(genericMessage);
      }
      return true;
    }

    let message: string;
    if (tMisc) {
      const key =
        normalizedMinutes === 1 ? 'rate_limit.minute_remaining' : 'rate_limit.minutes_remaining';
      const templated = tMisc(key, { minutes: normalizedMinutes });
      if (!templated || templated.includes(key)) {
        // Fallback to generic if translation missing
        message = tMisc('rate_limit.generic');
      } else {
        message = templated;
      }
    } else {
      message =
        normalizedMinutes === 1
          ? 'Rate limited: 1 minute until you can use this action again.'
          : `Rate limited: ${normalizedMinutes} minutes until you can use this action again.`;
    }
    options?.onMessage?.(message);
    if (!options?.suppressAlert) {
      alert(message);
    }
    return true;
  }

  return false;
}

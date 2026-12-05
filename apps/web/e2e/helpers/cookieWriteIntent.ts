import { COOKIE_WRITE_INTENT_HEADER, COOKIE_WRITE_INTENT_VALUE } from '@podverse/helpers';

/** Headers for a cookie-authenticated POST, PUT, PATCH, or DELETE. */
export const withCookieWriteIntent = (
  headers?: Record<string, string>
): Record<string, string> => ({
  [COOKIE_WRITE_INTENT_HEADER]: COOKIE_WRITE_INTENT_VALUE,
  ...headers,
});

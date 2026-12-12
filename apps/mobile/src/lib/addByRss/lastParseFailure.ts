import type { AddByRSSParseFailureReason, AddByRSSParseStatus } from '@podverse/helpers';

import {
  ADD_BY_RSS_PARSE_FAILED_CODE,
  ADD_BY_RSS_PAYLOAD_UNMAPPED_CODE,
} from './addByRssErrorLog';
import { credentialNoticeKeyForParse } from './credentials';

/**
 * What the last completed Add by RSS parse did to the failure mark stored on the device feed.
 *
 * A poll that ends while the parse is still queued or processing leaves the stored code alone.
 * The error log is a separate record: a later success clears this mark and leaves that row.
 */
export type AddByRssLastParseFailureDecision =
  | { kind: 'clear' }
  | { kind: 'set'; code: string }
  | { kind: 'unchanged' };

export type AddByRssLastParseOutcomeInput = {
  failureReason?: AddByRSSParseFailureReason;
  /** Null when the payload could not be read into a feed. A stored bundle is any other value. */
  mappedFeed: object | null;
  status: AddByRSSParseStatus | 'pending';
};

const credentialFailureReason = (
  code: string
):
  | 'credentials_rejected'
  | 'credentials_required'
  | 'credentials_withheld_insecure'
  | 'credentials_withheld_other_domain'
  | null => {
  switch (code) {
    case 'credentials_rejected':
    case 'credentials_required':
    case 'credentials_withheld_insecure':
    case 'credentials_withheld_other_domain':
      return code;
    default:
      return null;
  }
};

const isCredentialFailureReason = (
  reason: AddByRSSParseFailureReason
): reason is
  | 'credentials_rejected'
  | 'credentials_required'
  | 'credentials_withheld_insecure'
  | 'credentials_withheld_other_domain' => credentialFailureReason(reason) !== null;

/** The next stored failure code for one completed or still-open parse. */
export const decideAddByRssLastParseFailure = (
  result: AddByRssLastParseOutcomeInput
): AddByRssLastParseFailureDecision => {
  switch (result.status) {
    case 'failed':
      if (
        result.failureReason !== undefined &&
        isCredentialFailureReason(result.failureReason)
      ) {
        return { kind: 'set', code: result.failureReason };
      }
      return { kind: 'set', code: ADD_BY_RSS_PARSE_FAILED_CODE };
    case 'parsed':
      return result.mappedFeed === null
        ? { kind: 'set', code: ADD_BY_RSS_PAYLOAD_UNMAPPED_CODE }
        : { kind: 'clear' };
    case 'not_modified':
      return { kind: 'clear' };
    case 'pending':
    case 'processing':
    case 'queued':
      return { kind: 'unchanged' };
  }
};

/**
 * Column write for one parse, or null when the stored code stays as it is.
 * `lastParseFailure: null` clears the mark.
 */
export const lastParseFailurePatch = (
  result: AddByRssLastParseOutcomeInput
): { lastParseFailure: string | null } | null => {
  const decision = decideAddByRssLastParseFailure(result);
  if (decision.kind === 'unchanged') {
    return null;
  }
  if (decision.kind === 'clear') {
    return { lastParseFailure: null };
  }
  return { lastParseFailure: decision.code };
};

/** True when the feed row and grid cell draw the failure icon. */
export const showsAddByRssParseFailureIcon = (code: string | null | undefined): boolean =>
  typeof code === 'string' && code.length > 0;

const PARSE_FAILED_NOTICE_KEY = 'error_log.add_by_rss.parse_failed_notice';

export type AddByRssLastParseFailureNoticeKey =
  | typeof PARSE_FAILED_NOTICE_KEY
  | 'features.add_by_rss.basic_auth_requires'
  | 'features.add_by_rss.credentials_rejected'
  | 'features.add_by_rss.credentials_withheld';

const isLastParseFailureNoticeKey = (
  key: string
): key is Exclude<AddByRssLastParseFailureNoticeKey, typeof PARSE_FAILED_NOTICE_KEY> =>
  key === 'features.add_by_rss.basic_auth_requires' ||
  key === 'features.add_by_rss.credentials_rejected' ||
  key === 'features.add_by_rss.credentials_withheld';

/**
 * The sentence on the Add by RSS feed screen. Credential failures use the credential notice.
 * Every other stored code uses the parse-failed notice. Null when there is no stored code.
 */
export const addByRssLastParseFailureNoticeKey = (
  code: string | null | undefined
): AddByRssLastParseFailureNoticeKey | null => {
  if (code === null || code === undefined || code.length === 0) {
    return null;
  }
  const credentialReason = credentialFailureReason(code);
  if (credentialReason !== null) {
    const noticeKey = credentialNoticeKeyForParse({
      failureReason: credentialReason,
      status: 'failed',
    });
    if (noticeKey !== null && isLastParseFailureNoticeKey(noticeKey)) {
      return noticeKey;
    }
  }
  return PARSE_FAILED_NOTICE_KEY;
};

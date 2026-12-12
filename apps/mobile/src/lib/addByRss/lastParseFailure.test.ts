import { describe, expect, it } from 'vitest';

import {
  ADD_BY_RSS_PARSE_FAILED_CODE,
  ADD_BY_RSS_PAYLOAD_UNMAPPED_CODE,
} from './addByRssErrorLog';
import {
  addByRssLastParseFailureNoticeKey,
  lastParseFailurePatch,
  showsAddByRssParseFailureIcon,
} from './lastParseFailure';
import type { AddByRssLastParseOutcomeInput } from './lastParseFailure';

const STORED_BUNDLE = { items: [] };

const storedAfter = (
  previous: string | null,
  result: AddByRssLastParseOutcomeInput
): string | null => {
  const patch = lastParseFailurePatch(result);
  return patch === null ? previous : patch.lastParseFailure;
};

describe('last completed Add by RSS parse', () => {
  it('sets a failure code, which shows the icon, when the parse failed or could not be read', () => {
    const failed = storedAfter(null, { mappedFeed: null, status: 'failed' });
    const unmapped = storedAfter(null, { mappedFeed: null, status: 'parsed' });

    expect(failed).toBe(ADD_BY_RSS_PARSE_FAILED_CODE);
    expect(unmapped).toBe(ADD_BY_RSS_PAYLOAD_UNMAPPED_CODE);
    expect(showsAddByRssParseFailureIcon(failed)).toBe(true);
    expect(showsAddByRssParseFailureIcon(unmapped)).toBe(true);
    expect(addByRssLastParseFailureNoticeKey(failed)).toBe(
      'error_log.add_by_rss.parse_failed_notice'
    );
  });

  it('clears the code, which hides the icon, when the parse stores episodes or is unchanged', () => {
    const previous = ADD_BY_RSS_PARSE_FAILED_CODE;

    expect(storedAfter(previous, { mappedFeed: STORED_BUNDLE, status: 'parsed' })).toBeNull();
    expect(storedAfter(previous, { mappedFeed: null, status: 'not_modified' })).toBeNull();
    expect(
      showsAddByRssParseFailureIcon(
        storedAfter(previous, { mappedFeed: STORED_BUNDLE, status: 'parsed' })
      )
    ).toBe(false);
    expect(addByRssLastParseFailureNoticeKey(null)).toBeNull();
  });

  it('leaves the stored code unchanged when the poll ends still queued or processing', () => {
    const previous = ADD_BY_RSS_PARSE_FAILED_CODE;

    expect(storedAfter(previous, { mappedFeed: null, status: 'pending' })).toBe(previous);
    expect(storedAfter(previous, { mappedFeed: null, status: 'queued' })).toBe(previous);
    expect(storedAfter(previous, { mappedFeed: null, status: 'processing' })).toBe(previous);
    expect(storedAfter(null, { mappedFeed: null, status: 'pending' })).toBeNull();
    expect(showsAddByRssParseFailureIcon(previous)).toBe(true);
  });

  it('uses the credential notice when the stored code is a credential failure', () => {
    const rejected = storedAfter(null, {
      failureReason: 'credentials_rejected',
      mappedFeed: null,
      status: 'failed',
    });
    const withheld = storedAfter(null, {
      failureReason: 'credentials_withheld_other_domain',
      mappedFeed: null,
      status: 'failed',
    });

    expect(addByRssLastParseFailureNoticeKey(rejected)).toBe(
      'features.add_by_rss.credentials_rejected'
    );
    expect(addByRssLastParseFailureNoticeKey(withheld)).toBe(
      'features.add_by_rss.credentials_withheld'
    );
    expect(showsAddByRssParseFailureIcon(rejected)).toBe(true);
  });
});

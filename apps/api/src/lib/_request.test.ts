import { describe, expect, it } from 'vitest';

import { _request } from './_request.js';

describe('_request', () => {
  it.each([
    'http://169.254.169.254/latest/meta-data/',
    'http://10.0.0.5/transcript.vtt',
    'http://[fd00::1]/transcript.vtt',
    'file:///etc/passwd',
  ])('refuses a feed URL the outbound guard blocks: %s', async (url) => {
    await expect(_request(url)).rejects.toMatchObject({ code: 'OUTBOUND_URL_BLOCKED' });
  });
});

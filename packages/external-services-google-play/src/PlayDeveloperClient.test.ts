import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlayDeveloperClient } from './PlayDeveloperClient.js';

const SERVICE_ACCOUNT = {
  type: 'service_account',
  client_email: 'play-test@example.com',
  private_key: '-----BEGIN PRIVATE KEY-----\nnot-a-real-key\n-----END PRIVATE KEY-----\n',
};

describe('PlayDeveloperClient service account', () => {
  let directory: string | null = null;

  afterEach(() => {
    vi.restoreAllMocks();
    if (directory !== null) {
      rmSync(directory, { recursive: true, force: true });
      directory = null;
    }
  });

  function writeKey(body: unknown): string {
    directory = mkdtempSync(join(tmpdir(), 'play-developer-client-'));
    const path = join(directory, 'service-account.json');
    writeFileSync(path, JSON.stringify(body));
    return path;
  }

  it('loads a service account without the keyFilename deprecation', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const client = new PlayDeveloperClient({
      packageName: 'com.example.app',
      serviceAccountJsonPath: writeKey(SERVICE_ACCOUNT),
    });

    expect(client.getIdTokenVerifier()).toBeDefined();
    const messages = warn.mock.calls.map((call) => call.map(String).join(' '));
    expect(messages.some((message) => message.includes('keyFilename'))).toBe(false);
    expect(messages.some((message) => message.includes('fromJSON'))).toBe(false);
  });

  it('rejects a key file that is not a service account', () => {
    expect(
      () =>
        new PlayDeveloperClient({
          packageName: 'com.example.app',
          serviceAccountJsonPath: writeKey({
            type: 'external_account',
            client_email: 'play-test@example.com',
            private_key: 'not-a-key',
          }),
        })
    ).toThrow(/service account/);
  });
});

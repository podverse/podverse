import { afterEach, describe, expect, it } from 'vitest';

import { createFixtureCatalog, type FixtureCatalog } from '../test-fixtures.js';
import { seedOriginals, weblateLanguageCode } from './seed-originals.js';

const TOKEN = 'wlu_seed_token_do_not_print';

describe('weblateLanguageCode', () => {
  it('maps catalog locales onto Hosted Weblate language codes', () => {
    expect(weblateLanguageCode('es')).toBe('es');
    expect(weblateLanguageCode('pt-BR')).toBe('pt_BR');
    expect(weblateLanguageCode('el-GR')).toBe('el');
    expect(weblateLanguageCode('en-US')).toBe('en_US');
  });
});

describe('seedOriginals', () => {
  let fixture: FixtureCatalog | undefined;

  afterEach(() => {
    fixture?.cleanup();
    fixture = undefined;
  });

  it('lists targets on dry-run without a token', async () => {
    fixture = createFixtureCatalog();
    const targets = await seedOriginals({
      packageRoot: fixture.packageRoot,
      dryRun: true,
      layer: 'shared',
      locale: 'es',
      env: {},
      stdinIsTTY: false,
    });
    expect(targets).toHaveLength(1);
    expect(targets[0]?.layer).toBe('shared');
    expect(targets[0]?.locale).toBe('es');
  });

  it('refuses a live seed when the token is missing and stdin is not a TTY', async () => {
    fixture = createFixtureCatalog();
    await expect(
      seedOriginals({
        packageRoot: fixture.packageRoot,
        layer: 'shared',
        locale: 'es',
        env: {},
        stdinIsTTY: false,
      })
    ).rejects.toThrow('WEBLATE_API_TOKEN is unset');
  });

  it('uploads with conflicts=ignore so a second seed leaves existing translations', async () => {
    fixture = createFixtureCatalog();
    let conflicts: string | undefined;
    let method: string | undefined;
    const fetchImpl: typeof fetch = async (_input, init) => {
      const body = init?.body;
      if (body instanceof FormData) {
        const conflictsValue = body.get('conflicts');
        const methodValue = body.get('method');
        conflicts = typeof conflictsValue === 'string' ? conflictsValue : undefined;
        method = typeof methodValue === 'string' ? methodValue : undefined;
      }
      return new Response(
        JSON.stringify({ task_url: 'https://hosted.weblate.org/api/tasks/seed/' }),
        {
          status: 202,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    };
    const pollingFetch: typeof fetch = async (input, init) => {
      if (String(input).includes('/api/tasks/')) {
        return new Response(JSON.stringify({ completed: true, result: { result: true } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return fetchImpl(input, init);
    };
    await seedOriginals({
      packageRoot: fixture.packageRoot,
      layer: 'shared',
      locale: 'es',
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: pollingFetch,
    });
    expect(method).toBe('fuzzy');
    expect(conflicts).toBe('ignore');
  });

  it('uploads with the environment token and redacts it from failures', async () => {
    fixture = createFixtureCatalog();
    const fetchImpl: typeof fetch = async () =>
      new Response(`upload failed for ${TOKEN}`, { status: 500 });
    await expect(
      seedOriginals({
        packageRoot: fixture.packageRoot,
        layer: 'shared',
        locale: 'es',
        env: { WEBLATE_API_TOKEN: TOKEN },
        fetchImpl,
      })
    ).rejects.toThrow(/\[redacted\]/);
    await expect(
      seedOriginals({
        packageRoot: fixture.packageRoot,
        layer: 'shared',
        locale: 'es',
        env: { WEBLATE_API_TOKEN: TOKEN },
        fetchImpl,
      })
    ).rejects.not.toThrow(TOKEN);
  });
});

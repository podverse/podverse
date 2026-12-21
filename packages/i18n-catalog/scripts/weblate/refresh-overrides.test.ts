import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { writeJsonFile } from '../catalog-json.js';
import { createFixtureCatalog, type FixtureCatalog } from '../test-fixtures.js';
import { refreshOverrides } from './refresh-overrides.js';

const TOKEN = 'wlu_refresh_token_do_not_print';

describe('refreshOverrides', () => {
  let fixture: FixtureCatalog | undefined;

  afterEach(() => {
    fixture?.cleanup();
    fixture = undefined;
  });

  it('lists sparse override files on dry-run without a token', async () => {
    fixture = createFixtureCatalog({
      consumerOverrides: {
        es: { media_player: { auto_queue: 'Cola automática' } },
      },
    });
    const targets = await refreshOverrides({
      packageRoot: fixture.packageRoot,
      dryRun: true,
      layer: 'consumer',
      locale: 'es',
      env: {},
      stdinIsTTY: false,
    });
    expect(targets).toHaveLength(1);
    expect(targets[0]?.overrideCount).toBe(1);
  });

  it('uploads overrides as translated without marking drafts through seed flags', async () => {
    fixture = createFixtureCatalog();
    writeJsonFile(path.join(fixture.packageRoot, 'shared/overrides/es.json'), {
      language: { language: 'Idioma' },
    });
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
        JSON.stringify({ task_url: 'https://hosted.weblate.org/api/tasks/refresh/' }),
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
    await refreshOverrides({
      packageRoot: fixture.packageRoot,
      layer: 'shared',
      locale: 'es',
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: pollingFetch,
    });
    expect(method).toBe('translate');
    expect(conflicts).toBe('replace-translated');
  });
});

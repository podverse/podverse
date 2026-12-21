import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { configureWeblate, plannedConfigure } from './configure.js';

const TOKEN = 'wlu_test_token_do_not_print';
const PROJECT = 'podverse';

type RecordedCall = {
  method: string;
  url: string;
  body: unknown;
};

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function projectPayload(): Record<string, unknown> {
  return {
    slug: PROJECT,
    name: 'Podverse',
    web: 'https://podverse.fm',
    instructions:
      'Confirmed v4 human translations were imported where the NextGen meaning still matches. Unmatched v4 strings remain in the locked archive. See https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md.',
    translation_review: false,
    commit_policy: 20,
    new_lang: 'contact',
    enable_hooks: true,
    license: 'AGPL-3.0-or-later',
    locked: true,
  };
}

function componentPayload(layer: string): Record<string, unknown> {
  return {
    slug: layer,
    file_format: 'json-nested',
    file_format_params: { json_indent: 2, json_indent_style: 'spaces' },
    filemask: `packages/i18n-catalog/${layer}/overrides/*.json`,
    template: `packages/i18n-catalog/${layer}/originals/en-US.json`,
    edit_template: false,
    manage_units: false,
    new_base: '',
    merge_style: 'rebase',
    push_on_commit: true,
    push_on_update: false,
    allow_translation_propagation: false,
    enable_suggestions: true,
    check_flags: 'icu-message-format, icu-flags:xml',
    language_code_style: 'bcp_long',
    inherit_language_code_style: false,
    repo: 'https://github.com/podverse/podverse.git',
    vcs: 'github',
    linked_component:
      layer === 'shared' ? '' : `https://hosted.weblate.org/api/components/${PROJECT}/shared/`,
    addons: [],
  };
}

function createMockFetch(options: {
  projectExists: boolean;
  componentsExist: boolean;
  lockManagementPatchOnce?: boolean;
}): {
  fetchImpl: typeof fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const created = new Set<string>();
  const installedAddons = new Set<string>();
  const lockedPatches = new Set<string>();
  const legacy = new Set(['podverse-rn', 'podverse-web', 'glossary']);

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body });

    if (url.includes('/api/tasks/')) {
      return jsonResponse(200, { completed: false });
    }

    if (url.endsWith('/api/projects/') && method === 'POST') {
      return jsonResponse(403, { detail: 'No valid billing found or limit exceeded.' });
    }

    if (
      method === 'POST' &&
      url.includes(`/api/projects/${PROJECT}/`) &&
      url.endsWith('/components/')
    ) {
      const vcs =
        typeof body === 'object' && body !== null && 'vcs' in body && typeof body.vcs === 'string'
          ? body.vcs
          : '';
      if (vcs === 'github-app') {
        return jsonResponse(400, {
          type: 'validation_error',
          errors: [
            {
              code: 'invalid',
              detail: 'This version control system requires an integration import.',
              attr: 'vcs',
            },
          ],
        });
      }
      const slug =
        typeof body === 'object' && body !== null && 'slug' in body && typeof body.slug === 'string'
          ? body.slug
          : 'created';
      const repo =
        typeof body === 'object' && body !== null && 'repo' in body && typeof body.repo === 'string'
          ? body.repo
          : '';
      if (repo.startsWith('weblate://') && typeof body === 'object' && body !== null) {
        if ('branch' in body || 'push' in body || 'push_branch' in body) {
          return jsonResponse(400, {
            type: 'validation_error',
            errors: [
              {
                code: 'invalid',
                detail:
                  'Option is not available for linked repositories. Setting from linked component will be used.',
                attr: 'branch',
              },
            ],
          });
        }
      }
      created.add(`component:${slug}`);
      return jsonResponse(201, {
        slug,
        task_url: 'https://hosted.weblate.org/api/tasks/abc/',
      });
    }

    const lockMatch = url.match(/\/api\/(?:projects|components)\/podverse\/?(?:([^/]+)\/)?lock\/$/);
    if (lockMatch !== null) {
      return jsonResponse(200, { locked: method === 'POST' });
    }

    if (url.endsWith('/api/projects/podverse/components/') && method === 'GET') {
      const results = [
        ...[...legacy].map((slug) => ({
          slug,
          locked: true,
          lock_url: `https://hosted.weblate.org/api/components/podverse/${slug}/lock/`,
        })),
      ];
      return jsonResponse(200, { results, next: null });
    }

    if (url.endsWith('/api/addons/') && method === 'GET') {
      const results = [...installedAddons].map((layer) => ({
        name: 'weblate.cleanup.blank',
        component: `https://hosted.weblate.org/api/components/podverse/${layer}/`,
      }));
      return jsonResponse(200, { results, next: null });
    }

    const addonMatch = url.match(/\/api\/components\/podverse\/([^/]+)\/addons\/$/);
    if (addonMatch !== null) {
      const layer = addonMatch[1] ?? '';
      if (method === 'GET') {
        return jsonResponse(405, {
          type: 'client_error',
          errors: [{ code: 'method_not_allowed', detail: 'Method "GET" not allowed.', attr: null }],
        });
      }
      if (method === 'POST') {
        if (installedAddons.has(layer)) {
          return jsonResponse(400, { name: ['Add-on already installed: weblate.cleanup.blank'] });
        }
        installedAddons.add(layer);
        return jsonResponse(201, { name: 'weblate.cleanup.blank' });
      }
    }

    const componentMatch = url.match(/\/api\/components\/podverse\/([^/]+)\/$/);
    if (componentMatch !== null) {
      const layer = componentMatch[1] ?? '';
      if (legacy.has(layer)) {
        return jsonResponse(200, { slug: layer, locked: true });
      }
      if (method === 'GET' && !options.componentsExist && !created.has(`component:${layer}`)) {
        return jsonResponse(404, { detail: 'Not found' });
      }
      if (
        options.lockManagementPatchOnce === true &&
        method === 'PATCH' &&
        layer === 'management' &&
        !lockedPatches.has(layer)
      ) {
        lockedPatches.add(layer);
        return jsonResponse(423, {
          type: 'client_error',
          errors: [
            {
              code: 'repository-locked',
              detail:
                'Could not obtain the repository lock for podverse/shared to perform the operation.',
              attr: null,
            },
          ],
        });
      }
      if (method === 'PATCH' || method === 'GET') {
        created.add(`component:${layer}`);
        return jsonResponse(200, {
          ...componentPayload(layer),
          addons: installedAddons.has(layer) ? [{ name: 'weblate.cleanup.blank' }] : [],
        });
      }
    }

    if (url.endsWith(`/api/projects/${PROJECT}/`)) {
      if (method === 'GET' && !options.projectExists) {
        return jsonResponse(404, { detail: 'Not found' });
      }
      return jsonResponse(200, projectPayload());
    }

    if (url.endsWith(`/api/projects/${PROJECT}/lock/`)) {
      return jsonResponse(200, { locked: false });
    }

    return jsonResponse(500, { detail: `Unhandled ${method} ${url}` });
  };

  return { fetchImpl, calls };
}

describe('configureWeblate', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('prints the planned project and components on dry-run without a token', async () => {
    const plan = await configureWeblate({
      dryRun: true,
      env: {},
      stdinIsTTY: false,
    });
    expect(plan).toEqual(plannedConfigure({ env: {} }));
    expect(plan.project).toBe(PROJECT);
    expect(plan.components).toEqual([
      {
        slug: 'shared',
        name: 'Shared',
        filemask: 'packages/i18n-catalog/shared/overrides/*.json',
      },
      {
        slug: 'consumer',
        name: 'Consumer (Web + Mobile)',
        filemask: 'packages/i18n-catalog/consumer/overrides/*.json',
      },
      {
        slug: 'management',
        name: 'Management Web',
        filemask: 'packages/i18n-catalog/management/overrides/*.json',
      },
      {
        slug: 'mobile',
        name: 'Mobile Only',
        filemask: 'packages/i18n-catalog/mobile/overrides/*.json',
      },
    ]);
  });

  it('refuses a live run when the token is missing and stdin is not a TTY', async () => {
    await expect(
      configureWeblate({
        env: {},
        stdinIsTTY: false,
      })
    ).rejects.toThrow('WEBLATE_API_TOKEN is unset');
  });

  it('refuses to create a new Hosted Weblate project', async () => {
    const mock = createMockFetch({ projectExists: false, componentsExist: false });
    await expect(
      configureWeblate({
        env: { WEBLATE_API_TOKEN: TOKEN },
        fetchImpl: mock.fetchImpl,
      })
    ).rejects.toThrow('Weblate project podverse was not found');
    expect(
      mock.calls.some((call) => call.method === 'POST' && call.url.endsWith('/api/projects/'))
    ).toBe(false);
  });

  it('adds the four catalog components to the existing project when they are missing', async () => {
    const mock = createMockFetch({ projectExists: true, componentsExist: false });
    await configureWeblate({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
    });
    expect(
      mock.calls.some((call) => call.method === 'POST' && call.url.endsWith('/api/projects/'))
    ).toBe(false);
    const componentCreates = mock.calls.filter(
      (call) => call.method === 'POST' && call.url.endsWith('/api/projects/podverse/components/')
    );
    expect(componentCreates.length).toBe(4);
    expect(componentCreates[0]?.body).toEqual(
      expect.objectContaining({
        slug: 'shared',
        vcs: 'github',
        vcs_params: { create_merge_request: true },
        repo: 'https://github.com/podverse/podverse.git',
        file_format_params: { json_indent: 2, json_indent_style: 'spaces' },
      })
    );
    expect(componentCreates[1]?.body).toEqual(
      expect.objectContaining({
        slug: 'consumer',
        repo: 'weblate://podverse/shared',
        file_format_params: { json_indent: 2, json_indent_style: 'spaces' },
      })
    );
    expect(componentCreates[1]?.body).not.toEqual(
      expect.objectContaining({
        branch: 'develop',
      })
    );
    expect(
      componentCreates.some(
        (call) =>
          typeof call.body === 'object' &&
          call.body !== null &&
          'vcs' in call.body &&
          call.body.vcs === 'github-app'
      )
    ).toBe(false);
    expect(
      mock.calls.some(
        (call) => call.method === 'POST' && call.url.endsWith('/api/projects/podverse/lock/')
      )
    ).toBe(true);
    expect(
      mock.calls.some(
        (call) =>
          call.method === 'POST' && call.url.endsWith('/api/components/podverse/podverse-rn/lock/')
      )
    ).toBe(true);
  });

  it('updates an existing project and components without creating them again', async () => {
    const mock = createMockFetch({ projectExists: true, componentsExist: true });
    await configureWeblate({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
    });
    expect(
      mock.calls.some((call) => call.method === 'POST' && call.url.endsWith('/api/projects/'))
    ).toBe(false);
    expect(
      mock.calls.filter(
        (call) => call.method === 'POST' && call.url.endsWith('/api/projects/podverse/components/')
      ).length
    ).toBe(0);
    expect(mock.calls.some((call) => call.method === 'PATCH')).toBe(true);
    const componentPatches = mock.calls.filter(
      (call) => call.method === 'PATCH' && /\/api\/components\/podverse\/[^/]+\/$/.test(call.url)
    );
    expect(componentPatches.length).toBe(4);
    expect(
      componentPatches.every(
        (call) =>
          typeof call.body === 'object' &&
          call.body !== null &&
          'file_format_params' in call.body &&
          typeof call.body.file_format_params === 'object' &&
          call.body.file_format_params !== null &&
          'json_indent' in call.body.file_format_params &&
          call.body.file_format_params.json_indent === 2
      )
    ).toBe(true);
  });

  it('can run twice without creating the project, components, or addon again', async () => {
    const mock = createMockFetch({ projectExists: true, componentsExist: false });
    await configureWeblate({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
    });
    const componentCreatesAfterFirst = mock.calls.filter(
      (call) => call.method === 'POST' && call.url.endsWith('/api/projects/podverse/components/')
    ).length;
    await configureWeblate({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
    });
    expect(
      mock.calls.filter(
        (call) => call.method === 'POST' && call.url.endsWith('/api/projects/podverse/components/')
      ).length
    ).toBe(componentCreatesAfterFirst);
    expect(
      mock.calls.filter(
        (call) =>
          call.method === 'POST' && /\/api\/components\/podverse\/[^/]+\/addons\/$/.test(call.url)
      ).length
    ).toBe(4);
  });

  it('retries a component update when Weblate still holds the repository lock', async () => {
    const mock = createMockFetch({
      projectExists: true,
      componentsExist: false,
      lockManagementPatchOnce: true,
    });
    const lines: string[] = [];
    await configureWeblate({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
      log: (message) => {
        lines.push(message);
      },
    });
    expect(lines).toContain('Weblate repository is locked; retrying');
    expect(
      mock.calls.filter(
        (call) =>
          call.method === 'PATCH' && call.url.endsWith('/api/components/podverse/management/')
      ).length
    ).toBe(2);
  });

  it('continues when the create task is still running after the component exists', async () => {
    const mock = createMockFetch({ projectExists: true, componentsExist: false });
    await configureWeblate({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
    });
    expect(mock.calls.some((call) => call.url.includes('/api/tasks/'))).toBe(true);
    expect(
      mock.calls.filter(
        (call) => call.method === 'POST' && call.url.endsWith('/api/projects/podverse/components/')
      ).length
    ).toBe(4);
  });

  it('logs configure progress without printing the token', async () => {
    const mock = createMockFetch({ projectExists: true, componentsExist: false });
    const lines: string[] = [];
    await configureWeblate({
      env: { WEBLATE_API_TOKEN: TOKEN },
      fetchImpl: mock.fetchImpl,
      log: (message) => {
        lines.push(message);
      },
    });
    const output = lines.join('\n');
    expect(output).toContain('Configuring Weblate project podverse');
    expect(output).toContain('Creating component shared from GitHub');
    expect(output).toContain('Creating component consumer linked to shared');
    expect(output).toContain('Locking legacy component podverse-rn');
    expect(output).not.toContain(TOKEN);
  });

  it('does not include the token in a failed request error', async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(`denied for ${TOKEN}`, { status: 403 });
    await expect(
      configureWeblate({
        env: { WEBLATE_API_TOKEN: TOKEN },
        fetchImpl,
      })
    ).rejects.toThrow(/\[redacted\]/);
    await expect(
      configureWeblate({
        env: { WEBLATE_API_TOKEN: TOKEN },
        fetchImpl,
      })
    ).rejects.not.toThrow(TOKEN);
  });
});

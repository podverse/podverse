import { hasFlag, isCliEntry } from '../cli.js';
import { type LayerName, LAYERS } from '../locales.js';
import {
  inspectTask,
  isRecord,
  joinUrl,
  listPaginatedResults,
  weblateGetAllow404,
  weblateJson,
  type WeblateRequestOptions,
} from './api.js';
import {
  redactSecret,
  resolveWeblateConfig,
  resolveWeblateConnection,
  type WeblateConfig,
  type WeblateEnvOptions,
} from './env.js';

const PROJECT_NAME = 'Podverse';
const PROJECT_WEB = 'https://podverse.fm';
const REPO_URL = 'https://github.com/podverse/podverse.git';
const REPO_BRANCH = 'develop';
const CHECK_FLAGS = 'icu-message-format, icu-flags:xml';
const ADDON_NAME = 'weblate.cleanup.blank';
const COMMIT_POLICY_SKIP_NEEDS_EDITING = 20;
const LANGUAGE_CODE_STYLE = 'bcp_long';
const SOURCE_LANGUAGE = 'en_US';
const JSON_INDENT = 2;
const FILE_FORMAT_PARAMS = {
  json_indent: JSON_INDENT,
  json_indent_style: 'spaces',
} as const;
const LEGACY_COMPONENT_SLUGS = ['podverse-rn', 'podverse-web', 'glossary'] as const;

const PROJECT_INSTRUCTIONS = [
  'Translate Shared, Consumer (Web + Mobile), Management Web, and Mobile Only.',
  'The Deprecated: v4 archive (locked) category keeps the old Podverse translations readable.',
  'Confirmed v4 human translations were imported where the NextGen meaning still matches. Unmatched v4 strings remain in the locked archive. See https://github.com/podverse/podverse/blob/develop/docs/localization/V4-TRANSLATION-MIGRATION.md.',
  'Yellow Needs editing strings are AI drafts. Confirming or editing a yellow string marks it human-verified and writes it to overrides/.',
  'Keep {placeholders} and XML tags intact.',
  'Legal agreements are not in Weblate.',
].join(' ');

const COMPONENT_NAMES: Record<LayerName, string> = {
  shared: 'Shared',
  consumer: 'Consumer (Web + Mobile)',
  management: 'Management Web',
  mobile: 'Mobile Only',
};

export type ConfigureLog = (message: string) => void;

export type ConfigureOptions = WeblateEnvOptions & {
  dryRun?: boolean;
  fetchImpl?: typeof fetch;
  log?: ConfigureLog;
};

export type ConfigureComponentPlan = {
  slug: LayerName;
  name: string;
  filemask: string;
};

export type ConfigurePlan = {
  project: string;
  url: string;
  components: ConfigureComponentPlan[];
};

function projectSettings(): Record<string, unknown> {
  return {
    name: PROJECT_NAME,
    web: PROJECT_WEB,
    instructions: PROJECT_INSTRUCTIONS,
    translation_review: false,
    commit_policy: COMMIT_POLICY_SKIP_NEEDS_EDITING,
    new_lang: 'contact',
    enable_hooks: true,
    license: 'AGPL-3.0-or-later',
  };
}

function componentFilemask(layer: LayerName): string {
  return `packages/i18n-catalog/${layer}/overrides/*.json`;
}

function componentTemplate(layer: LayerName): string {
  return `packages/i18n-catalog/${layer}/originals/en-US.json`;
}

function sharedCreatePayload(): Record<string, unknown> {
  return {
    name: COMPONENT_NAMES.shared,
    slug: 'shared',
    vcs: 'github',
    vcs_params: { create_merge_request: true },
    repo: REPO_URL,
    branch: REPO_BRANCH,
    filemask: componentFilemask('shared'),
    template: componentTemplate('shared'),
    source_language: SOURCE_LANGUAGE,
    file_format: 'json-nested',
    file_format_params: FILE_FORMAT_PARAMS,
    edit_template: false,
    manage_units: false,
    new_base: '',
    merge_style: 'rebase',
    push_on_commit: true,
    push_on_update: false,
    allow_translation_propagation: false,
    enable_suggestions: true,
    check_flags: CHECK_FLAGS,
    language_code_style: LANGUAGE_CODE_STYLE,
    inherit_language_code_style: false,
  };
}

function linkedCreatePayload(layer: LayerName, project: string): Record<string, unknown> {
  return {
    name: COMPONENT_NAMES[layer],
    slug: layer,
    repo: `weblate://${project}/shared`,
    filemask: componentFilemask(layer),
    template: componentTemplate(layer),
    source_language: SOURCE_LANGUAGE,
    file_format: 'json-nested',
    file_format_params: FILE_FORMAT_PARAMS,
    edit_template: false,
    manage_units: false,
    new_base: '',
    merge_style: 'rebase',
    allow_translation_propagation: false,
    enable_suggestions: true,
    check_flags: CHECK_FLAGS,
    language_code_style: LANGUAGE_CODE_STYLE,
    inherit_language_code_style: false,
  };
}

function componentPatchPayload(layer: LayerName, existingVcs?: string): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: COMPONENT_NAMES[layer],
    filemask: componentFilemask(layer),
    template: componentTemplate(layer),
    file_format: 'json-nested',
    file_format_params: FILE_FORMAT_PARAMS,
    edit_template: false,
    manage_units: false,
    new_base: '',
    merge_style: 'rebase',
    allow_translation_propagation: false,
    enable_suggestions: true,
    check_flags: CHECK_FLAGS,
    language_code_style: LANGUAGE_CODE_STYLE,
    inherit_language_code_style: false,
  };
  if (layer === 'shared') {
    if (existingVcs !== 'github-app') {
      payload.vcs = 'github';
    }
    payload.vcs_params = { create_merge_request: true };
    payload.push_on_commit = true;
    payload.push_on_update = false;
  }
  return payload;
}

function emptyToString(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value);
}

function alreadyPresent(error: unknown): boolean {
  const message = error instanceof Error ? error.message : '';
  return /already exists/i.test(message) || /already installed/i.test(message);
}

function addonComponentUrl(addon: unknown): string {
  if (!isRecord(addon) || typeof addon.component !== 'string') {
    return '';
  }
  return addon.component.replace(/\/$/, '');
}

function addonMatches(addon: unknown, componentUrl: string): boolean {
  if (!isRecord(addon) || addon.name !== ADDON_NAME) {
    return false;
  }
  const listedComponent = addonComponentUrl(addon);
  if (listedComponent === '') {
    return true;
  }
  return listedComponent === componentUrl.replace(/\/$/, '');
}

async function componentHasCleanupAddon(
  componentUrl: string,
  componentPayload: unknown,
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): Promise<boolean> {
  if (isRecord(componentPayload) && Array.isArray(componentPayload.addons)) {
    if (componentPayload.addons.some((addon) => addonMatches(addon, componentUrl))) {
      return true;
    }
    const addonUrls = componentPayload.addons.filter((addon) => typeof addon === 'string');
    if (addonUrls.length === 0) {
      return false;
    }
  }

  const listed = await listPaginatedResults(
    joinUrl(config.url, '/api/addons/'),
    apiOptions(config, fetchImpl, log)
  );
  return listed.some((addon) => addonMatches(addon, componentUrl));
}

const CREATE_WAIT_MS = 600_000;
const WAIT_LOG_MS = 15_000;

function defaultLog(message: string): void {
  console.info(message);
}

function createSafeLog(log: ConfigureLog, token: string): ConfigureLog {
  return (message: string) => {
    log(redactSecret(message, token));
  };
}

function elapsedSeconds(started: number): number {
  return Math.max(0, Math.round((Date.now() - started) / 1000));
}

function apiOptions(
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): WeblateRequestOptions {
  return {
    fetchImpl,
    token: config.token,
    onRetry: (status) => {
      if (status === 423) {
        log('Weblate repository is locked; retrying');
        return;
      }
      log('Weblate throttled a request; retrying');
    },
  };
}

function createdTaskUrl(payload: unknown): string {
  if (!isRecord(payload) || typeof payload.task_url !== 'string') {
    return '';
  }
  return payload.task_url;
}

function isThrottled(error: unknown): boolean {
  return error instanceof Error && error.message.includes('Weblate request failed (429)');
}

async function getComponentAllow404(
  url: string,
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): Promise<unknown | undefined> {
  const started = Date.now();
  let loggedThrottle = false;
  while (Date.now() - started < CREATE_WAIT_MS) {
    try {
      return await weblateGetAllow404(url, apiOptions(config, fetchImpl, log));
    } catch (error) {
      if (!isThrottled(error)) {
        throw error;
      }
      if (!loggedThrottle) {
        log('Weblate throttled a request; retrying');
        loggedThrottle = true;
      }
      await new Promise((resolve) => {
        setTimeout(resolve, 1000);
      });
    }
  }
  throw new Error(`Weblate request stayed throttled for ${url}`);
}

async function waitForCreatedComponent(
  createdPayload: unknown,
  componentUrl: string,
  label: string,
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): Promise<void> {
  const taskUrl = createdTaskUrl(createdPayload);
  const started = Date.now();
  let lastLog = started;
  log(`Waiting for component ${label} to appear`);
  while (Date.now() - started < CREATE_WAIT_MS) {
    if (taskUrl !== '') {
      await inspectTask(taskUrl, config.token, fetchImpl);
    }
    const existing = await getComponentAllow404(componentUrl, config, fetchImpl, log);
    if (existing !== undefined) {
      log(`Component ${label} is available`);
      return;
    }
    if (Date.now() - lastLog >= WAIT_LOG_MS) {
      log(`Still waiting for component ${label} (${elapsedSeconds(started)}s)`);
      lastLog = Date.now();
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
  }
  throw new Error(`Weblate resource did not appear: ${componentUrl}`);
}

async function waitForExisting(
  url: string,
  label: string,
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): Promise<unknown> {
  const started = Date.now();
  let lastLog = started;
  while (Date.now() - started < CREATE_WAIT_MS) {
    const existing = await getComponentAllow404(url, config, fetchImpl, log);
    if (existing !== undefined) {
      return existing;
    }
    if (Date.now() - lastLog >= WAIT_LOG_MS) {
      log(`Still waiting for component ${label} (${elapsedSeconds(started)}s)`);
      lastLog = Date.now();
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
  }
  throw new Error(`Weblate resource did not appear: ${url}`);
}

function normalizeFlags(value: unknown): string {
  return emptyToString(value)
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(', ');
}

function assertEqual(label: string, actual: unknown, expected: unknown): void {
  if (actual !== expected) {
    throw new Error(`${label} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  }
}

function verifyProject(payload: unknown, project: string): void {
  if (!isRecord(payload)) {
    throw new Error('Weblate project GET returned a non-object');
  }
  assertEqual('project slug', payload.slug, project);
  assertEqual('project name', payload.name, PROJECT_NAME);
  assertEqual('project web', payload.web, PROJECT_WEB);
  assertEqual('translation_review', payload.translation_review, false);
  assertEqual('commit_policy', payload.commit_policy, COMMIT_POLICY_SKIP_NEEDS_EDITING);
  assertEqual('new_lang', payload.new_lang, 'contact');
  assertEqual('enable_hooks', payload.enable_hooks, true);
  assertEqual('license', payload.license, 'AGPL-3.0-or-later');
  const instructions = emptyToString(payload.instructions);
  if (!instructions.includes('V4-TRANSLATION-MIGRATION.md')) {
    throw new Error('project instructions are missing the v4 migration index link');
  }
}

function verifyComponent(payload: unknown, layer: LayerName, project: string): void {
  if (!isRecord(payload)) {
    throw new Error(`Weblate component ${layer} GET returned a non-object`);
  }
  assertEqual(`${layer} slug`, payload.slug, layer);
  assertEqual(`${layer} file_format`, payload.file_format, 'json-nested');
  if (!isRecord(payload.file_format_params)) {
    throw new Error(`${layer} file_format_params is missing`);
  }
  assertEqual(`${layer} json_indent`, payload.file_format_params.json_indent, JSON_INDENT);
  assertEqual(`${layer} filemask`, payload.filemask, componentFilemask(layer));
  assertEqual(`${layer} template`, payload.template, componentTemplate(layer));
  assertEqual(`${layer} edit_template`, payload.edit_template, false);
  assertEqual(`${layer} manage_units`, payload.manage_units, false);
  assertEqual(`${layer} new_base`, emptyToString(payload.new_base), '');
  assertEqual(`${layer} merge_style`, payload.merge_style, 'rebase');
  assertEqual(`${layer} push_on_commit`, payload.push_on_commit, true);
  assertEqual(`${layer} push_on_update`, payload.push_on_update, false);
  assertEqual(
    `${layer} allow_translation_propagation`,
    payload.allow_translation_propagation,
    false
  );
  assertEqual(`${layer} enable_suggestions`, payload.enable_suggestions, true);
  assertEqual(`${layer} check_flags`, normalizeFlags(payload.check_flags), CHECK_FLAGS);
  assertEqual(`${layer} language_code_style`, payload.language_code_style, LANGUAGE_CODE_STYLE);
  assertEqual(`${layer} inherit_language_code_style`, payload.inherit_language_code_style, false);

  const filemask = emptyToString(payload.filemask);
  if (filemask.includes('originals/') || filemask.includes('apps/api/legal/')) {
    throw new Error(`${layer} filemask points at a forbidden path: ${filemask}`);
  }
  if (layer === 'shared') {
    const vcs = emptyToString(payload.vcs);
    if (vcs !== 'github' && vcs !== 'github-app') {
      throw new Error(`shared vcs is ${JSON.stringify(vcs)}, expected "github" or "github-app"`);
    }
  } else {
    const repo = emptyToString(payload.repo);
    const linked = emptyToString(payload.linked_component).replace(/\/+$/, '');
    const expectedRepo = `weblate://${project}/shared`;
    const linkedToShared =
      repo === expectedRepo ||
      linked === `${project}/shared` ||
      linked === 'shared' ||
      linked.endsWith('/shared');
    if (!linkedToShared) {
      throw new Error(`${layer} is not linked to ${expectedRepo}`);
    }
  }
}

async function setLock(
  url: string,
  locked: boolean,
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): Promise<void> {
  await weblateJson(url, {
    ...apiOptions(config, fetchImpl, log),
    method: 'POST',
    json: { lock: locked },
  });
}

async function ensureProject(
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): Promise<void> {
  const projectUrl = joinUrl(config.url, `/api/projects/${encodeURIComponent(config.project)}/`);
  log(`Looking up project ${config.project}`);
  const existing = await weblateGetAllow404(projectUrl, apiOptions(config, fetchImpl, log));
  if (existing === undefined) {
    throw new Error(
      `Weblate project ${config.project} was not found. Configure updates the existing Hosted Weblate project.`
    );
  }
  if (isRecord(existing) && existing.locked === true) {
    log(`Unlocking project ${config.project}`);
    await setLock(joinUrl(projectUrl, '/lock/'), false, config, fetchImpl, log);
  }
  log(`Updating project ${config.project} settings`);
  await weblateJson(projectUrl, {
    ...apiOptions(config, fetchImpl, log),
    method: 'PATCH',
    json: projectSettings(),
  });
  const verified = await weblateJson(projectUrl, apiOptions(config, fetchImpl, log));
  verifyProject(verified.payload, config.project);
  log(`Project ${config.project} settings verified`);
}

async function keepLegacyComponentsLocked(
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): Promise<void> {
  const listed = await listPaginatedResults(
    joinUrl(config.url, `/api/projects/${encodeURIComponent(config.project)}/components/`),
    apiOptions(config, fetchImpl, log)
  );
  for (const slug of LEGACY_COMPONENT_SLUGS) {
    const existing = listed.find((item) => isRecord(item) && item.slug === slug);
    if (!isRecord(existing)) {
      continue;
    }
    const lockUrl = typeof existing.lock_url === 'string' ? existing.lock_url : '';
    if (lockUrl === '') {
      throw new Error(`Weblate component ${slug} is missing lock_url`);
    }
    log(`Locking legacy component ${slug}`);
    await setLock(lockUrl, true, config, fetchImpl, log);
  }
}

async function unlockCatalogComponent(
  componentUrl: string,
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  log: ConfigureLog
): Promise<void> {
  await setLock(joinUrl(componentUrl, '/lock/'), false, config, fetchImpl, log);
}

async function createSharedComponent(
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  componentUrl: string,
  log: ConfigureLog
): Promise<void> {
  const createUrl = joinUrl(
    config.url,
    `/api/projects/${encodeURIComponent(config.project)}/components/`
  );
  try {
    log('Creating component shared from GitHub');
    const created = await weblateJson(createUrl, {
      ...apiOptions(config, fetchImpl, log),
      method: 'POST',
      json: sharedCreatePayload(),
    });
    await waitForCreatedComponent(created.payload, componentUrl, 'shared', config, fetchImpl, log);
  } catch (error) {
    if (!alreadyPresent(error)) {
      throw error;
    }
    log('Component shared already exists');
  }
}

async function ensureComponent(
  config: WeblateConfig,
  fetchImpl: typeof fetch,
  layer: LayerName,
  log: ConfigureLog
): Promise<void> {
  const componentUrl = joinUrl(
    config.url,
    `/api/components/${encodeURIComponent(config.project)}/${encodeURIComponent(layer)}/`
  );
  log(`Checking component ${layer}`);
  const existing = await getComponentAllow404(componentUrl, config, fetchImpl, log);
  if (existing === undefined) {
    if (layer === 'shared') {
      await createSharedComponent(config, fetchImpl, componentUrl, log);
    } else {
      try {
        log(`Creating component ${layer} linked to shared`);
        const created = await weblateJson(
          joinUrl(config.url, `/api/projects/${encodeURIComponent(config.project)}/components/`),
          {
            ...apiOptions(config, fetchImpl, log),
            method: 'POST',
            json: linkedCreatePayload(layer, config.project),
          }
        );
        await waitForCreatedComponent(created.payload, componentUrl, layer, config, fetchImpl, log);
      } catch (error) {
        if (!alreadyPresent(error)) {
          throw error;
        }
        log(`Component ${layer} already exists`);
      }
    }
    await waitForExisting(componentUrl, layer, config, fetchImpl, log);
  } else {
    log(`Component ${layer} already exists`);
  }

  log(`Updating component ${layer} settings`);
  const existingVcs =
    isRecord(existing) && typeof existing.vcs === 'string' ? existing.vcs : undefined;
  const patched = await weblateJson(componentUrl, {
    ...apiOptions(config, fetchImpl, log),
    method: 'PATCH',
    json: componentPatchPayload(layer, existingVcs),
  });

  const addonsUrl = joinUrl(componentUrl, '/addons/');
  let hasAddon = false;
  try {
    hasAddon = await componentHasCleanupAddon(
      componentUrl,
      patched.payload,
      config,
      fetchImpl,
      log
    );
  } catch (error) {
    log(`Could not list addons for ${layer}; will try installing ${ADDON_NAME}`);
    if (!(error instanceof Error)) {
      throw error;
    }
  }
  if (!hasAddon) {
    try {
      log(`Installing addon ${ADDON_NAME} on ${layer}`);
      await weblateJson(addonsUrl, {
        ...apiOptions(config, fetchImpl, log),
        method: 'POST',
        json: { name: ADDON_NAME },
      });
    } catch (error) {
      if (!alreadyPresent(error)) {
        throw error;
      }
      log(`Addon ${ADDON_NAME} already installed on ${layer}`);
    }
  } else {
    log(`Addon ${ADDON_NAME} already installed on ${layer}`);
  }

  const verified = await weblateJson(componentUrl, apiOptions(config, fetchImpl, log));
  verifyComponent(verified.payload, layer, config.project);
  log(`Component ${layer} settings verified`);
  await unlockCatalogComponent(componentUrl, config, fetchImpl, log);
  log(`Component ${layer} unlocked`);
}

export function plannedConfigure(options: ConfigureOptions = {}): ConfigurePlan {
  const connection = resolveWeblateConnection(options);
  return {
    project: connection.project,
    url: connection.url,
    components: LAYERS.map((slug) => ({
      slug,
      name: COMPONENT_NAMES[slug],
      filemask: componentFilemask(slug),
    })),
  };
}

export async function configureWeblate(options: ConfigureOptions = {}): Promise<ConfigurePlan> {
  const plan = plannedConfigure(options);
  if (options.dryRun === true) {
    return plan;
  }

  const config = await resolveWeblateConfig(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = createSafeLog(options.log ?? defaultLog, config.token);
  log(`Configuring Weblate project ${config.project} at ${config.url}`);
  let configureError: unknown;
  try {
    await ensureProject(config, fetchImpl, log);
    for (const layer of LAYERS) {
      await ensureComponent(config, fetchImpl, layer, log);
    }
  } catch (error) {
    configureError = error;
  }
  try {
    await keepLegacyComponentsLocked(config, fetchImpl, log);
  } catch (lockError) {
    if (configureError === undefined) {
      throw lockError;
    }
  }
  if (configureError !== undefined) {
    throw configureError;
  }
  return plan;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = hasFlag(args, '--dry-run');

  try {
    const plan = await configureWeblate({ dryRun });
    if (dryRun) {
      console.info(`Dry run: would configure Weblate project ${plan.project} at ${plan.url}`);
      for (const component of plan.components) {
        console.info(`- ${component.name} (${component.slug}): ${component.filemask}`);
      }
      return;
    }
    console.info(`Configured Weblate project ${plan.project} at ${plan.url}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Weblate configure failed';
    console.error(message);
    process.exit(1);
  }
}

if (isCliEntry(import.meta.url)) {
  void main();
}

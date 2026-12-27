import type {
  ApiKeyPermissions,
  ApiKeyPresetId,
  ApiKeyResource,
  CrudAction,
} from '@podverse/helpers';
import {
  API_KEY_RESOURCES,
  apiDocsUrl,
  apiDocsYamlUrl,
  apiKeyResourceSupportsAction,
  crudMaskToActions,
  findApiKeyPresetId,
} from '@podverse/helpers';

export { apiDocsUrl, apiDocsYamlUrl };

export type ApiKeyPermissionSummary =
  | { kind: 'preset'; presetId: ApiKeyPresetId }
  | { kind: 'custom'; lines: { resource: ApiKeyResource; actions: CrudAction[] }[] };

export type ApiKeyPresetLabelKey =
  'settings.developer.preset_read_only' | 'settings.developer.preset_full_access';

export type ApiKeyResourceLabelKey =
  | 'settings.account.account'
  | 'misc.settings'
  | 'subscriptions.subscriptions'
  | 'settings.developer.resources.add_by_rss'
  | 'settings.developer.resources.playlists'
  | 'media_player.queue.queue'
  | 'settings.developer.resources.history'
  | 'settings.developer.resources.clips'
  | 'misc.notifications';

export type ApiKeyActionLabelKey =
  | 'misc.create'
  | 'settings.developer.actions.read'
  | 'settings.developer.actions.update'
  | 'misc.delete';

/**
 * Preset when the mask matches one exactly, including bits no route checks. Otherwise one line
 * per resource that still has a supported action.
 */
export function summarizeApiKeyPermissions(
  permissions: ApiKeyPermissions
): ApiKeyPermissionSummary {
  const presetId = findApiKeyPresetId(permissions);
  if (presetId !== null) {
    return { kind: 'preset', presetId };
  }

  const lines: { resource: ApiKeyResource; actions: CrudAction[] }[] = [];
  for (const resource of API_KEY_RESOURCES) {
    const actions = crudMaskToActions(permissions[resource]).filter((action) =>
      apiKeyResourceSupportsAction(resource, action)
    );
    if (actions.length > 0) {
      lines.push({ resource, actions });
    }
  }
  return { kind: 'custom', lines };
}

export function apiKeyPresetLabelKey(presetId: ApiKeyPresetId): ApiKeyPresetLabelKey {
  switch (presetId) {
    case 'read_only':
      return 'settings.developer.preset_read_only';
    case 'full_access':
      return 'settings.developer.preset_full_access';
    default: {
      const unexpected: never = presetId;
      throw new Error(`Unknown API key preset: ${String(unexpected)}`);
    }
  }
}

export function apiKeyResourceLabelKey(resource: ApiKeyResource): ApiKeyResourceLabelKey {
  switch (resource) {
    case 'account':
      return 'settings.account.account';
    case 'settings':
      return 'misc.settings';
    case 'subscriptions':
      return 'subscriptions.subscriptions';
    case 'add_by_rss':
      return 'settings.developer.resources.add_by_rss';
    case 'playlists':
      return 'settings.developer.resources.playlists';
    case 'queue':
      return 'media_player.queue.queue';
    case 'history':
      return 'settings.developer.resources.history';
    case 'clips':
      return 'settings.developer.resources.clips';
    case 'notifications':
      return 'misc.notifications';
    default: {
      const unexpected: never = resource;
      throw new Error(`Unknown API key resource: ${String(unexpected)}`);
    }
  }
}

export function apiKeyActionLabelKey(action: CrudAction): ApiKeyActionLabelKey {
  switch (action) {
    case 'create':
      return 'misc.create';
    case 'read':
      return 'settings.developer.actions.read';
    case 'update':
      return 'settings.developer.actions.update';
    case 'delete':
      return 'misc.delete';
    default: {
      const unexpected: never = action;
      throw new Error(`Unknown API key action: ${String(unexpected)}`);
    }
  }
}

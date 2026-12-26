import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

type InfoPlistModConfig = {
  ios?: { infoPlist?: Record<string, unknown> };
  modRequest: { introspect?: boolean };
  modResults: Record<string, unknown>;
};

type PluginConfig = {
  name: string;
  slug: string;
  mods?: {
    ios?: {
      infoPlist?: (config: InfoPlistModConfig) => Promise<InfoPlistModConfig>;
    };
  };
};

const withPodverseCarPlay: (
  config: PluginConfig
) => PluginConfig = require('./withPodverseCarPlay');

const runInfoPlistMod = async (modConfig: InfoPlistModConfig): Promise<InfoPlistModConfig> => {
  const configured = withPodverseCarPlay({ name: 'Podverse Next', slug: 'podverse-next' });
  const infoPlistMod = configured.mods?.ios?.infoPlist;
  if (typeof infoPlistMod !== 'function') {
    throw new Error('Expected withPodverseCarPlay to register an ios.infoPlist mod.');
  }
  return await infoPlistMod(modConfig);
};

describe('withPodverseCarPlay Info.plist mod', () => {
  it('returns early during Expo config introspection when Info.plist is empty', async () => {
    const result = await runInfoPlistMod({
      modRequest: { introspect: true },
      modResults: {},
    });

    expect(result.modResults).toEqual({});
  });

  it('adds the CarPlay scene beside Expo phone scenes during prebuild', async () => {
    const result = await runInfoPlistMod({
      modRequest: { introspect: false },
      modResults: {
        UIApplicationSceneManifest: {
          UIApplicationSupportsMultipleScenes: false,
          UISceneConfigurations: {
            UIWindowSceneSessionRoleApplication: [
              {
                UISceneClassName: 'UIWindowScene',
                UISceneConfigurationName: 'Default Configuration',
                UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
              },
            ],
          },
        },
      },
    });

    expect(result.modResults).toEqual({
      UIApplicationSceneManifest: {
        UIApplicationSupportsMultipleScenes: false,
        UISceneConfigurations: {
          UIWindowSceneSessionRoleApplication: [
            {
              UISceneClassName: 'UIWindowScene',
              UISceneConfigurationName: 'Default Configuration',
              UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
            },
          ],
          CPTemplateApplicationSceneSessionRoleApplication: [
            {
              UISceneClassName: 'CPTemplateApplicationScene',
              UISceneConfigurationName: 'PodverseCarPlay',
              UISceneDelegateClassName: 'PodverseCarPlaySceneDelegate',
            },
          ],
        },
      },
    });
  });

  it('throws during prebuild when the phone scene is missing', async () => {
    await expect(
      runInfoPlistMod({
        modRequest: { introspect: false },
        modResults: {},
      })
    ).rejects.toThrow('Info.plist has no phone scene in UIApplicationSceneManifest');
  });
});

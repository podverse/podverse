import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

type XcodeProject = {
  parseSync: () => void;
  writeSync: () => string;
  pbxNativeTargetSection: () => Record<string, { name?: string }>;
};

const xcode = require('xcode') as {
  project: (projectPath: string) => XcodeProject;
};

type AppExtensionDeclaration = {
  targetName: string;
  bundleIdentifier: string;
};

type DeclaredMobileConfig = {
  ios?: { bundleIdentifier?: string };
  extra?: {
    eas?: {
      projectId?: string;
      build?: {
        experimental?: {
          ios?: { appExtensions?: AppExtensionDeclaration[] };
        };
      };
    };
  };
};

const { addNotificationServiceExtension, declareNotificationServiceExtension } =
  require('./notificationServiceExtension') as {
    addNotificationServiceExtension: (project: XcodeProject) => {
      bundleId: string;
      created: boolean;
    };
    declareNotificationServiceExtension: (config: DeclaredMobileConfig) => {
      extra: {
        eas: {
          projectId?: string;
          build: {
            experimental: {
              ios: { appExtensions: AppExtensionDeclaration[] };
            };
          };
        };
      };
    };
  };

const fixturePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'fixtures',
  'app.pbxproj'
);

const loadProject = (): XcodeProject => {
  const projectPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nse-')), 'project.pbxproj');
  fs.copyFileSync(fixturePath, projectPath);
  const project = xcode.project(projectPath);
  project.parseSync();
  return project;
};

describe('addNotificationServiceExtension', () => {
  it('adds one extension target and leaves a second call unchanged', () => {
    const project = loadProject();
    const first = addNotificationServiceExtension(project);
    const second = addNotificationServiceExtension(project);
    const extensionTargets = Object.entries(project.pbxNativeTargetSection()).filter(
      ([key, target]) =>
        !key.endsWith('_comment') && (target.name ?? '').includes('ImageNotification')
    );

    expect(first).toEqual({
      bundleId: 'com.podverse.app.next.ImageNotification',
      created: true,
    });
    expect(second.created).toBe(false);
    expect(extensionTargets).toHaveLength(1);

    const written = project.writeSync();
    expect(written).toContain('PodverseNext/ImageNotification/NotificationService.swift');
    expect(written).toContain(
      'PRODUCT_BUNDLE_IDENTIFIER = com.podverse.app.next.ImageNotification;'
    );
    expect(written).toContain('dstSubfolderSpec = 13;');
    expect(written).not.toContain('fileEncoding = undefined');
  });
});

describe('declareNotificationServiceExtension', () => {
  it('registers the extension with EAS and keeps other extra values', () => {
    const declared = declareNotificationServiceExtension({
      ios: { bundleIdentifier: 'com.podverse.app.next' },
      extra: {
        eas: {
          projectId: 'b6f9f8a2-ea16-44b1-b725-2942c35b6f33',
          build: {
            experimental: {
              ios: {
                appExtensions: [
                  {
                    targetName: 'OtherExtension',
                    bundleIdentifier: 'com.podverse.app.next.OtherExtension',
                  },
                  {
                    targetName: 'ImageNotification',
                    bundleIdentifier: 'com.example.stale',
                  },
                ],
              },
            },
          },
        },
      },
    });

    expect(declared.extra.eas.projectId).toBe('b6f9f8a2-ea16-44b1-b725-2942c35b6f33');
    expect(declared.extra.eas.build.experimental.ios.appExtensions).toEqual([
      {
        targetName: 'OtherExtension',
        bundleIdentifier: 'com.podverse.app.next.OtherExtension',
      },
      {
        targetName: 'ImageNotification',
        bundleIdentifier: 'com.podverse.app.next.ImageNotification',
      },
    ]);
  });

  it('requires the app bundle identifier', () => {
    expect(() => declareNotificationServiceExtension({})).toThrow(/ios.bundleIdentifier/);
  });
});

import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

type FossSigningEnv = {
  FOSS_ANDROID_KEYSTORE_PATH?: string;
  FOSS_ANDROID_KEYSTORE_PASSWORD?: string;
  FOSS_ANDROID_KEY_ALIAS?: string;
  FOSS_ANDROID_KEY_PASSWORD?: string;
};

const fossSigningModule: {
  applyFossSigningToAppBuildGradle: (contents: string) => string;
  hasExternalKeystoreEnv: (env: FossSigningEnv) => boolean;
  missingExternalKeystoreEnvVars: (env: FossSigningEnv) => string[];
} = require('./fossSigning');
const { applyFossSigningToAppBuildGradle, hasExternalKeystoreEnv, missingExternalKeystoreEnvVars } =
  fossSigningModule;

const BUILD_GRADLE = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig = signingConfigs.debug
        }
        release {
            signingConfig = signingConfigs.debug
        }
    }
}
`;

describe('FOSS signing env validation', () => {
  it('accepts all four external keystore variables', () => {
    const env = {
      FOSS_ANDROID_KEYSTORE_PATH: '/tmp/test.keystore',
      FOSS_ANDROID_KEYSTORE_PASSWORD: 'store-password',
      FOSS_ANDROID_KEY_ALIAS: 'test',
      FOSS_ANDROID_KEY_PASSWORD: 'key-password',
    };
    expect(missingExternalKeystoreEnvVars(env)).toEqual([]);
    expect(hasExternalKeystoreEnv(env)).toBe(true);
  });

  it('lists missing and blank variables', () => {
    expect(
      missingExternalKeystoreEnvVars({
        FOSS_ANDROID_KEYSTORE_PATH: '/tmp/test.keystore',
        FOSS_ANDROID_KEYSTORE_PASSWORD: '  ',
      })
    ).toEqual([
      'FOSS_ANDROID_KEYSTORE_PASSWORD',
      'FOSS_ANDROID_KEY_ALIAS',
      'FOSS_ANDROID_KEY_PASSWORD',
    ]);
    expect(hasExternalKeystoreEnv({})).toBe(false);
  });
});

describe('applyFossSigningToAppBuildGradle', () => {
  it('adds a release signing config and points release builds at it', () => {
    const result = applyFossSigningToAppBuildGradle(BUILD_GRADLE);

    expect(result).toContain(`        release {
            storeFile file(System.getenv("FOSS_ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("FOSS_ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("FOSS_ANDROID_KEY_ALIAS")
            keyPassword System.getenv("FOSS_ANDROID_KEY_PASSWORD")
            enableV1Signing = false
            enableV2Signing = true
            enableV3Signing = true
        }
        debug {`);
    expect(result.match(/signingConfig = signingConfigs\.debug/g)).toHaveLength(1);
    expect(result.match(/signingConfig = signingConfigs\.release/g)).toHaveLength(1);
    expect(result).not.toContain('storePassword "');
  });

  it('accepts Gradle Groovy space-assignment syntax', () => {
    const groovySyntax = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            signingConfig signingConfigs.debug
        }
    }
}
`;
    const result = applyFossSigningToAppBuildGradle(groovySyntax);
    expect(result).toContain('            signingConfig signingConfigs.release\n');
    expect(result).not.toContain('signingConfig = signingConfigs.release');
  });

  it('is idempotent', () => {
    const once = applyFossSigningToAppBuildGradle(BUILD_GRADLE);
    expect(applyFossSigningToAppBuildGradle(once)).toBe(once);
  });

  it('fails clearly when the generated template changes', () => {
    expect(() => applyFossSigningToAppBuildGradle('android {}')).toThrow(/signingConfigs/);
  });
});

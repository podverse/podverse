import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

type AndroidFlavorEnv = {
  EXPO_PUBLIC_MOBILE_BILLING?: string;
  EXPO_PUBLIC_MOBILE_PUSH_PROVIDER?: string;
  MOBILE_ANDROID_FLAVOR?: string;
};

// createRequire returns an untyped module. The assertion matches module.exports.
const { androidFlavorFromEnv, assertFossAndroidEnv, fossAndroidVersionCode, isFossAndroidFlavor } =
  require('./androidFlavor') as {
    androidFlavorFromEnv: (env: AndroidFlavorEnv) => 'play' | 'foss';
    assertFossAndroidEnv: (env: AndroidFlavorEnv) => void;
    fossAndroidVersionCode: (version: string) => number;
    isFossAndroidFlavor: (env: AndroidFlavorEnv) => boolean;
  };

const fossEnvMessage =
  'MOBILE_ANDROID_FLAVOR=foss needs EXPO_PUBLIC_MOBILE_PUSH_PROVIDER="unifiedpush" and EXPO_PUBLIC_MOBILE_BILLING="unavailable".';

describe('androidFlavorFromEnv', () => {
  it('resolves unset, empty, and play to play, and foss to foss', () => {
    expect(androidFlavorFromEnv({})).toBe('play');
    expect(androidFlavorFromEnv({ MOBILE_ANDROID_FLAVOR: '' })).toBe('play');
    expect(androidFlavorFromEnv({ MOBILE_ANDROID_FLAVOR: '  play ' })).toBe('play');
    expect(androidFlavorFromEnv({ MOBILE_ANDROID_FLAVOR: 'foss' })).toBe('foss');
    expect(isFossAndroidFlavor({})).toBe(false);
    expect(isFossAndroidFlavor({ MOBILE_ANDROID_FLAVOR: 'foss' })).toBe(true);
  });

  it('rejects any other flavor', () => {
    expect(() => androidFlavorFromEnv({ MOBILE_ANDROID_FLAVOR: 'fdroid' })).toThrow(
      'MOBILE_ANDROID_FLAVOR must be "play" or "foss" (got "fdroid").'
    );
  });
});

describe('fossAndroidVersionCode', () => {
  it('derives versionCode from major.minor.patch', () => {
    expect(fossAndroidVersionCode('5.6.0')).toBe(5006000);
    expect(fossAndroidVersionCode('5.10.12')).toBe(5010012);
  });

  it('rejects a version that cannot be a free-software versionCode', () => {
    expect(() => fossAndroidVersionCode('5.6')).toThrow('Version "5.6" must be plain N.N.N.');
    expect(() => fossAndroidVersionCode('5.6.0-beta.1')).toThrow(
      'Version "5.6.0-beta.1" must be plain N.N.N.'
    );
    expect(() => fossAndroidVersionCode('5.1000.0')).toThrow(
      'Version "5.1000.0" has a minor or patch above 999.'
    );
    expect(() => fossAndroidVersionCode('0.105.4')).toThrow(
      'Version "0.105.4" derives versionCode 105004, which must be greater than 105004.'
    );
    expect(() => fossAndroidVersionCode('2101.0.0')).toThrow(
      'Version "2101.0.0" derives versionCode 2101000000, which is above 2100000000.'
    );
  });
});

describe('assertFossAndroidEnv', () => {
  it('accepts unifiedpush with billing unavailable', () => {
    expect(() =>
      assertFossAndroidEnv({
        EXPO_PUBLIC_MOBILE_BILLING: 'unavailable',
        EXPO_PUBLIC_MOBILE_PUSH_PROVIDER: 'unifiedpush',
      })
    ).not.toThrow();
    expect(() =>
      assertFossAndroidEnv({
        EXPO_PUBLIC_MOBILE_BILLING: ' unavailable ',
        EXPO_PUBLIC_MOBILE_PUSH_PROVIDER: '  unifiedpush  ',
      })
    ).not.toThrow();
  });

  it('rejects fcm, none, and store billing', () => {
    expect(() =>
      assertFossAndroidEnv({
        EXPO_PUBLIC_MOBILE_BILLING: 'unavailable',
        EXPO_PUBLIC_MOBILE_PUSH_PROVIDER: 'fcm',
      })
    ).toThrow(fossEnvMessage);
    expect(() =>
      assertFossAndroidEnv({
        EXPO_PUBLIC_MOBILE_BILLING: 'unavailable',
        EXPO_PUBLIC_MOBILE_PUSH_PROVIDER: 'none',
      })
    ).toThrow(fossEnvMessage);
    expect(() =>
      assertFossAndroidEnv({
        EXPO_PUBLIC_MOBILE_BILLING: 'store',
        EXPO_PUBLIC_MOBILE_PUSH_PROVIDER: 'unifiedpush',
      })
    ).toThrow(fossEnvMessage);
  });
});

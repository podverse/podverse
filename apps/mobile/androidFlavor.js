/**
 * Android build flavor, free-software application id, and version code.
 * This file is JavaScript because the Expo config loader compiles `app.config.ts` and then Node
 * requires the result. A sibling `.ts` import does not resolve there.
 */

const FOSS_ANDROID_APPLICATION_ID = 'com.podverse.fdroid';

/** Published versionCode of the v4 F-Droid app. A free-software build must sort above it. */
const V4_FDROID_LAST_VERSION_CODE = 105004;

/** Highest versionCode Android accepts. */
const ANDROID_VERSION_CODE_CEILING = 2100000000;

/**
 * @param {unknown} value
 * @returns {string}
 */
const trimmed = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {'play' | 'foss'}
 */
const androidFlavorFromEnv = (env) => {
  const flavor = trimmed(env.MOBILE_ANDROID_FLAVOR);
  if (flavor === '' || flavor === 'play') {
    return 'play';
  }
  if (flavor === 'foss') {
    return 'foss';
  }
  throw new Error(`MOBILE_ANDROID_FLAVOR must be "play" or "foss" (got "${flavor}").`);
};

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {boolean}
 */
const isFossAndroidFlavor = (env) => androidFlavorFromEnv(env) === 'foss';

/**
 * Free-software builds require UnifiedPush and no store billing. Callers invoke this only
 * after the flavor is `foss`.
 * @param {NodeJS.ProcessEnv} env
 * @returns {void}
 */
const assertFossAndroidEnv = (env) => {
  const push = trimmed(env.EXPO_PUBLIC_MOBILE_PUSH_PROVIDER);
  const billing = trimmed(env.EXPO_PUBLIC_MOBILE_BILLING);
  if (push !== 'unifiedpush' || billing !== 'unavailable') {
    throw new Error(
      'MOBILE_ANDROID_FLAVOR=foss needs EXPO_PUBLIC_MOBILE_PUSH_PROVIDER="unifiedpush" and EXPO_PUBLIC_MOBILE_BILLING="unavailable".'
    );
  }
};

/**
 * @param {string} version
 * @returns {number}
 */
const fossAndroidVersionCode = (version) => {
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`Version "${String(version)}" must be plain N.N.N.`);
  }
  const parts = version.split('.');
  const major = Number(parts[0]);
  const minor = Number(parts[1]);
  const patch = Number(parts[2]);
  if (minor > 999 || patch > 999) {
    throw new Error(`Version "${version}" has a minor or patch above 999.`);
  }
  const code = major * 1000000 + minor * 1000 + patch;
  if (code <= V4_FDROID_LAST_VERSION_CODE) {
    throw new Error(
      `Version "${version}" derives versionCode ${code}, ` +
        `which must be greater than ${V4_FDROID_LAST_VERSION_CODE}.`
    );
  }
  if (code > ANDROID_VERSION_CODE_CEILING) {
    throw new Error(
      `Version "${version}" derives versionCode ${code}, ` +
        `which is above ${ANDROID_VERSION_CODE_CEILING}.`
    );
  }
  return code;
};

module.exports = {
  FOSS_ANDROID_APPLICATION_ID,
  V4_FDROID_LAST_VERSION_CODE,
  androidFlavorFromEnv,
  isFossAndroidFlavor,
  assertFossAndroidEnv,
  fossAndroidVersionCode,
};

/**
 * Gradle signing support for the free-software APK when an external keystore is supplied.
 * Keeps every keystore value in the environment; the generated Gradle file reads env vars.
 */

const EXTERNAL_KEYSTORE_ENV_VARS = [
  'FOSS_ANDROID_KEYSTORE_PATH',
  'FOSS_ANDROID_KEYSTORE_PASSWORD',
  'FOSS_ANDROID_KEY_ALIAS',
  'FOSS_ANDROID_KEY_PASSWORD',
];

const RELEASE_SIGNING_CONFIG = `        release {
            storeFile file(System.getenv("FOSS_ANDROID_KEYSTORE_PATH"))
            storePassword System.getenv("FOSS_ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("FOSS_ANDROID_KEY_ALIAS")
            keyPassword System.getenv("FOSS_ANDROID_KEY_PASSWORD")
            enableV1Signing = false
            enableV2Signing = true
            enableV3Signing = true
        }`;

const trimmedEnv = (env, name) => {
  const value = env[name];
  return typeof value === 'string' ? value.trim() : '';
};

const missingExternalKeystoreEnvVars = (env) =>
  EXTERNAL_KEYSTORE_ENV_VARS.filter((name) => trimmedEnv(env, name) === '');

const hasExternalKeystoreEnv = (env) => missingExternalKeystoreEnvVars(env).length === 0;

const applyFossSigningToAppBuildGradle = (contents) => {
  if (contents.includes('System.getenv("FOSS_ANDROID_KEYSTORE_PATH")')) {
    return contents;
  }

  const lines = contents.split('\n');
  const signingConfigsIndex = lines.findIndex((line) => /^\s*signingConfigs\s*\{\s*$/.test(line));
  if (signingConfigsIndex === -1) {
    throw new Error('Generated app/build.gradle has no signingConfigs block.');
  }

  const buildTypesIndex = lines.findIndex((line) => /^\s*buildTypes\s*\{\s*$/.test(line));
  if (buildTypesIndex === -1) {
    throw new Error('Generated app/build.gradle has no buildTypes block.');
  }

  let releaseIndex = -1;
  for (let i = buildTypesIndex + 1; i < lines.length; i += 1) {
    if (/^\s*release\s*\{\s*$/.test(lines[i])) {
      releaseIndex = i;
      break;
    }
  }
  if (releaseIndex === -1) {
    throw new Error('Generated app/build.gradle has no release buildType.');
  }

  let releaseSigningIndex = -1;
  let releaseSigningMatch = null;
  for (let i = releaseIndex + 1; i < lines.length; i += 1) {
    const debugMatch = lines[i].match(/^(\s*)signingConfig(\s*(?:=\s*)?)signingConfigs\.debug\s*$/);
    if (debugMatch) {
      releaseSigningIndex = i;
      releaseSigningMatch = debugMatch;
      break;
    }
    if (/^\s*signingConfig(?:\s*=\s*|\s+)signingConfigs\.release\s*$/.test(lines[i])) {
      return contents;
    }
  }
  if (releaseSigningIndex === -1 || releaseSigningMatch === null) {
    throw new Error('Release buildType does not reference signingConfigs.debug.');
  }

  lines[releaseSigningIndex] =
    `${releaseSigningMatch[1]}signingConfig${releaseSigningMatch[2]}signingConfigs.release`;

  lines.splice(signingConfigsIndex + 1, 0, RELEASE_SIGNING_CONFIG);

  return lines.join('\n');
};

module.exports = {
  EXTERNAL_KEYSTORE_ENV_VARS,
  applyFossSigningToAppBuildGradle,
  hasExternalKeystoreEnv,
  missingExternalKeystoreEnvVars,
};

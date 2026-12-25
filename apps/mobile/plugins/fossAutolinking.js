/**
 * Expo module autolinking excludes for the free-software Android build.
 * `react-native.config.js` only disables React Native community autolinking; packages with an
 * `expo-module.config.json` are also discovered by Expo module autolinking.
 */

const FOSS_EXPO_AUTOLINKING_EXCLUDE = ['expo-iap'];

const applyFossExpoAutolinkingExcludes = (contents) => {
  if (contents.includes('expoAutolinking.exclude =')) {
    return contents;
  }

  const lines = contents.split('\n');
  const useExpoModulesIndex = lines.findIndex((line) =>
    /^\s*expoAutolinking\.useExpoModules\(\)\s*$/.test(line)
  );
  if (useExpoModulesIndex === -1) {
    throw new Error('Generated settings.gradle has no expoAutolinking.useExpoModules() call.');
  }

  const indent = lines[useExpoModulesIndex].match(/^\s*/)[0];
  const excluded = FOSS_EXPO_AUTOLINKING_EXCLUDE.map((name) => `"${name}"`).join(', ');
  lines.splice(useExpoModulesIndex, 0, `${indent}expoAutolinking.exclude = [${excluded}]`);
  return lines.join('\n');
};

module.exports = {
  FOSS_EXPO_AUTOLINKING_EXCLUDE,
  applyFossExpoAutolinkingExcludes,
};

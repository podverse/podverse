const { createRunOncePlugin, withSettingsGradle } = require('expo/config-plugins');

const { applyFossExpoAutolinkingExcludes } = require('./fossAutolinking');

const withPodverseFossNativeModules = (config) =>
  withSettingsGradle(config, (next) => {
    next.modResults.contents = applyFossExpoAutolinkingExcludes(next.modResults.contents);
    return next;
  });

module.exports = createRunOncePlugin(
  withPodverseFossNativeModules,
  'with-podverse-foss-native-modules',
  '1.0.0'
);

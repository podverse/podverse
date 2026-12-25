const { createRunOncePlugin, withAppBuildGradle } = require('expo/config-plugins');

const { applyFossSigningToAppBuildGradle, hasExternalKeystoreEnv } = require('./fossSigning');

const withPodverseFossSigning = (config) => {
  if (!hasExternalKeystoreEnv(process.env)) {
    return config;
  }

  return withAppBuildGradle(config, (next) => {
    next.modResults.contents = applyFossSigningToAppBuildGradle(next.modResults.contents);
    return next;
  });
};

module.exports = createRunOncePlugin(
  withPodverseFossSigning,
  'with-podverse-foss-signing',
  '1.0.0'
);

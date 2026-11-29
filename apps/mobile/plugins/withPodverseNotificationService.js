const { createRunOncePlugin, withXcodeProject } = require('expo/config-plugins');

const {
  addNotificationServiceExtension,
  copyExtensionSources,
} = require('./notificationServiceExtension');

/**
 * Adds the notification service extension on prebuild.
 * The extension downloads the push image. iOS shows the app icon when it is absent.
 */
const withPodverseNotificationService = (config) =>
  withXcodeProject(config, (modConfig) => {
    copyExtensionSources(modConfig.modRequest.platformProjectRoot);
    addNotificationServiceExtension(modConfig.modResults);
    return modConfig;
  });

module.exports = createRunOncePlugin(
  withPodverseNotificationService,
  'podverse-notification-service',
  '1.0.0'
);

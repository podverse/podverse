const { createRunOncePlugin, withXcodeProject } = require('expo/config-plugins');

const {
  addNotificationServiceExtension,
  copyExtensionSources,
  declareNotificationServiceExtension,
} = require('./notificationServiceExtension');

/**
 * Adds the notification service extension on prebuild.
 * The extension downloads the push image. iOS shows the app icon when it is absent.
 * The EAS declaration is what gives that target a provisioning profile and development team.
 */
const withPodverseNotificationService = (config) =>
  withXcodeProject(declareNotificationServiceExtension(config), (modConfig) => {
    copyExtensionSources(modConfig.modRequest.platformProjectRoot, {
      version: modConfig.version,
      buildNumber: modConfig.ios?.buildNumber,
    });
    addNotificationServiceExtension(modConfig.modResults);
    return modConfig;
  });

module.exports = createRunOncePlugin(
  withPodverseNotificationService,
  'podverse-notification-service',
  '1.0.0'
);

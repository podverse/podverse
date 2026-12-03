/**
 * Network security config for every Android variant.
 *
 * Enclosures and artwork are served over plain HTTP by many hosts, so cleartext stays allowed
 * in general, and the app's own HTTPS API never accepts it. The main manifest points at that
 * file and does not set a blanket cleartext flag.
 */
const fs = require('fs');
const path = require('path');

const {
  AndroidConfig,
  createRunOncePlugin,
  withAndroidManifest,
  withDangerousMod,
} = require('expo/config-plugins');

const {
  NETWORK_SECURITY_CONFIG_RESOURCE,
  buildNetworkSecurityConfigXml,
  resolveCleartextDeniedHosts,
} = require('./androidNetworkSecurity');

const withPodverseAndroidNetworkSecurity = (config) => {
  const withManifest = withAndroidManifest(config, (next) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(next.modResults);
    application.$['android:networkSecurityConfig'] = `@xml/${NETWORK_SECURITY_CONFIG_RESOURCE}`;
    delete application.$['android:usesCleartextTraffic'];
    return next;
  });

  return withDangerousMod(withManifest, [
    'android',
    async (next) => {
      const filePath = path.join(
        next.modRequest.platformProjectRoot,
        `app/src/main/res/xml/${NETWORK_SECURITY_CONFIG_RESOURCE}.xml`
      );
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(
        filePath,
        buildNetworkSecurityConfigXml(resolveCleartextDeniedHosts(process.env))
      );
      return next;
    },
  ]);
};

module.exports = createRunOncePlugin(
  withPodverseAndroidNetworkSecurity,
  'with-podverse-android-network-security'
);

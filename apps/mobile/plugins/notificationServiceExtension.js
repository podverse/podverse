const fs = require('fs');
const path = require('path');

const TARGET_NAME = 'ImageNotification';
const SOURCE_RELATIVE_PATH = 'PodverseNext/ImageNotification/NotificationService.swift';
const PLIST_RELATIVE_PATH = 'PodverseNext/ImageNotification/Info.plist';

const COPIED_BUILD_SETTINGS = [
  'CODE_SIGN_IDENTITY',
  'CODE_SIGN_STYLE',
  'CURRENT_PROJECT_VERSION',
  'DEVELOPMENT_TEAM',
  'IPHONEOS_DEPLOYMENT_TARGET',
  'MARKETING_VERSION',
  'SWIFT_ENABLE_EXPLICIT_MODULES',
  'SWIFT_VERSION',
  'TARGETED_DEVICE_FAMILY',
  'VERSIONING_SYSTEM',
];

const unquote = (value) => {
  if (typeof value !== 'string') {
    return value;
  }
  return value.replace(/^"(.*)"$/, '$1');
};

const commentKey = (uuid) => `${uuid}_comment`;

const isCommentKey = (key) => key.endsWith('_comment');

const nativeTargets = (project) => {
  const section = project.pbxNativeTargetSection();
  return Object.keys(section)
    .filter((key) => !isCommentKey(key))
    .map((uuid) => ({ uuid, target: section[uuid] }));
};

const findTargetByName = (project, name) =>
  nativeTargets(project).find((entry) => unquote(entry.target.name) === name) ?? null;

const configurationsFor = (project, targetUuid) => {
  const target = project.pbxNativeTargetSection()[targetUuid];
  const listId = unquote(target.buildConfigurationList);
  const list = project.pbxXCConfigurationList()[listId];
  const configs = project.pbxXCBuildConfigurationSection();
  return list.buildConfigurations.map((entry) => configs[entry.value]).filter(Boolean);
};

const appSourceGroupKey = (project) => {
  const mainGroupKey = project.getFirstProject().firstProject.mainGroup;
  const mainGroup = project.getPBXGroupByKey(mainGroupKey);
  const groups = project.hash.project.objects.PBXGroup;
  for (const child of mainGroup?.children ?? []) {
    const group = groups[child.value];
    if (group && unquote(group.name) === 'PodverseNext') {
      return child.value;
    }
  }
  return project.findPBXGroupKey({ name: 'PodverseNext' });
};

const ensureSection = (project, name) => {
  if (!project.hash.project.objects[name]) {
    project.hash.project.objects[name] = {};
  }
};

const ensureTargetAttributes = (project, appUuid, extensionUuid) => {
  const projectId = project.getFirstProject().uuid;
  const projectObject = project.pbxProjectSection()[projectId];
  projectObject.attributes = projectObject.attributes ?? {};
  projectObject.attributes.TargetAttributes = projectObject.attributes.TargetAttributes ?? {};
  const appAttributes = projectObject.attributes.TargetAttributes[appUuid] ?? {};
  const extensionAttributes = projectObject.attributes.TargetAttributes[extensionUuid] ?? {};
  projectObject.attributes.TargetAttributes[extensionUuid] = {
    ...extensionAttributes,
    ProvisioningStyle: 'Automatic',
    ...(appAttributes.DevelopmentTeam ? { DevelopmentTeam: appAttributes.DevelopmentTeam } : {}),
  };
};

const applyExtensionBuildSettings = (project, appUuid, extensionUuid, bundleId) => {
  const appConfigs = configurationsFor(project, appUuid);
  for (const config of configurationsFor(project, extensionUuid)) {
    const appConfig = appConfigs.find((candidate) => candidate.name === config.name);
    const settings = config.buildSettings;
    if (appConfig) {
      for (const key of COPIED_BUILD_SETTINGS) {
        if (appConfig.buildSettings[key] !== undefined) {
          settings[key] = appConfig.buildSettings[key];
        }
      }
    }
    settings.APPLICATION_EXTENSION_API_ONLY = 'YES';
    settings.CLANG_ENABLE_MODULES = 'YES';
    settings.CODE_SIGN_STYLE = settings.CODE_SIGN_STYLE ?? 'Automatic';
    settings.GENERATE_INFOPLIST_FILE = 'NO';
    settings.INFOPLIST_FILE = PLIST_RELATIVE_PATH;
    settings.IPHONEOS_DEPLOYMENT_TARGET = settings.IPHONEOS_DEPLOYMENT_TARGET ?? '16.4';
    settings.LD_RUNPATH_SEARCH_PATHS =
      '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"';
    settings.PRODUCT_BUNDLE_IDENTIFIER = bundleId;
    settings.PRODUCT_MODULE_NAME = TARGET_NAME;
    settings.PRODUCT_NAME = TARGET_NAME;
    settings.SKIP_INSTALL = 'YES';
    settings.SWIFT_VERSION = settings.SWIFT_VERSION ?? '5.0';
    delete settings.CODE_SIGN_ENTITLEMENTS;
  }
};

const stripUndefinedFields = (object) => {
  for (const key of Object.keys(object)) {
    if (object[key] === undefined) {
      delete object[key];
    }
  }
};

const cleanExtensionFileReferences = (project) => {
  const section = project.pbxFileReferenceSection();
  for (const key of Object.keys(section)) {
    if (isCommentKey(key)) {
      continue;
    }
    const file = section[key];
    const filePath = unquote(file.path ?? '');
    if (filePath.includes(TARGET_NAME)) {
      stripUndefinedFields(file);
    }
  }
};

const renameEmbedPhase = (project) => {
  const section = project.hash.project.objects.PBXCopyFilesBuildPhase;
  if (!section) {
    return;
  }
  const buildFiles = project.pbxBuildFileSection();
  for (const key of Object.keys(section)) {
    if (isCommentKey(key)) {
      continue;
    }
    const phase = section[key];
    if (String(phase.dstSubfolderSpec) !== '13') {
      continue;
    }
    phase.name = '"Embed Foundation Extensions"';
    if (section[commentKey(key)]) {
      section[commentKey(key)] = 'Embed Foundation Extensions';
    }
    for (const target of nativeTargets(project)) {
      for (const buildPhase of target.target.buildPhases ?? []) {
        if (buildPhase.value === key) {
          buildPhase.comment = 'Embed Foundation Extensions';
        }
      }
    }
    for (const file of phase.files ?? []) {
      const buildFile = buildFiles[file.value];
      if (buildFile) {
        buildFile.settings = { ATTRIBUTES: ['RemoveHeadersOnCopy'] };
      }
      const buildFileComment = buildFiles[commentKey(file.value)];
      if (typeof buildFileComment === 'string') {
        buildFiles[commentKey(file.value)] = buildFileComment.replace(
          ' in Copy Files',
          ' in Embed Foundation Extensions'
        );
      }
      if (typeof file.comment === 'string') {
        file.comment = file.comment.replace(' in Copy Files', ' in Embed Foundation Extensions');
      }
    }
  }
};

const addSourceFile = (project, extensionUuid) => {
  const groupKey = appSourceGroupKey(project);
  if (!groupKey) {
    throw new Error('withPodverseNotificationService: PodverseNext group was not found');
  }
  project.addBuildPhase([], 'PBXSourcesBuildPhase', 'Sources', extensionUuid);
  const added = project.addSourceFile(SOURCE_RELATIVE_PATH, { target: extensionUuid }, groupKey);
  if (!added) {
    throw new Error('withPodverseNotificationService: failed to add NotificationService.swift');
  }
  project.addFile(PLIST_RELATIVE_PATH, groupKey);
};

/**
 * Adds the notification service extension target to a parsed Xcode project.
 * A second call leaves the existing target in place.
 */
const addNotificationServiceExtension = (project) => {
  const app = project.getFirstTarget();
  const appBundleId = configurationsFor(project, app.uuid)
    .map((config) => unquote(config.buildSettings.PRODUCT_BUNDLE_IDENTIFIER))
    .find((value) => typeof value === 'string' && value !== '');
  if (!appBundleId) {
    throw new Error('withPodverseNotificationService: the app target has no bundle identifier');
  }

  const existing = findTargetByName(project, TARGET_NAME);
  if (existing) {
    return { bundleId: `${appBundleId}.${TARGET_NAME}`, created: false };
  }

  ensureSection(project, 'PBXTargetDependency');
  ensureSection(project, 'PBXContainerItemProxy');

  const created = project.addTarget(
    TARGET_NAME,
    'app_extension',
    TARGET_NAME,
    `${appBundleId}.${TARGET_NAME}`
  );
  addSourceFile(project, created.uuid);
  applyExtensionBuildSettings(project, app.uuid, created.uuid, `${appBundleId}.${TARGET_NAME}`);
  ensureTargetAttributes(project, app.uuid, created.uuid);
  renameEmbedPhase(project);
  cleanExtensionFileReferences(project);
  return { bundleId: `${appBundleId}.${TARGET_NAME}`, created: true };
};

/**
 * EAS reads this before prebuild and creates the extension provisioning profile.
 * The extension has no entitlements.
 */
const notificationServiceExtensionConfig = (bundleIdentifier) => {
  if (typeof bundleIdentifier !== 'string' || bundleIdentifier === '') {
    throw new Error('withPodverseNotificationService: ios.bundleIdentifier is required');
  }
  return {
    targetName: TARGET_NAME,
    bundleIdentifier: `${bundleIdentifier}.${TARGET_NAME}`,
  };
};

const declareNotificationServiceExtension = (config) => {
  const extension = notificationServiceExtensionConfig(config.ios?.bundleIdentifier);
  const extra = { ...(config.extra ?? {}) };
  const eas = { ...(extra.eas ?? {}) };
  const build = { ...(eas.build ?? {}) };
  const experimental = { ...(build.experimental ?? {}) };
  const ios = { ...(experimental.ios ?? {}) };
  const existing = Array.isArray(ios.appExtensions) ? ios.appExtensions : [];
  return {
    ...config,
    extra: {
      ...extra,
      eas: {
        ...eas,
        build: {
          ...build,
          experimental: {
            ...experimental,
            ios: {
              ...ios,
              appExtensions: [
                ...existing.filter((entry) => entry?.targetName !== TARGET_NAME),
                extension,
              ],
            },
          },
        },
      },
    },
  };
};

/**
 * The extension's version and build number must equal the app's, or App Store Connect
 * flags the mismatch. The app's Info.plist holds them as literals, so this one does too.
 */
const copyExtensionSources = (iosRoot, { version, buildNumber }) => {
  if (typeof version !== 'string' || version === '') {
    throw new Error('withPodverseNotificationService: version is required');
  }
  const resolvedBuildNumber =
    typeof buildNumber === 'string' && buildNumber !== '' ? buildNumber : '1';
  const destinationDir = path.join(iosRoot, 'PodverseNext', 'ImageNotification');
  fs.mkdirSync(destinationDir, { recursive: true });
  const templateDir = path.join(__dirname, 'ios');
  fs.copyFileSync(
    path.join(templateDir, 'NotificationService.swift'),
    path.join(destinationDir, 'NotificationService.swift')
  );
  const plist = fs
    .readFileSync(path.join(templateDir, 'ImageNotification-Info.plist'), 'utf8')
    .replace('__APP_VERSION__', version)
    .replace('__APP_BUILD_NUMBER__', resolvedBuildNumber);
  fs.writeFileSync(path.join(destinationDir, 'Info.plist'), plist);
};

module.exports = {
  PLIST_RELATIVE_PATH,
  SOURCE_RELATIVE_PATH,
  TARGET_NAME,
  addNotificationServiceExtension,
  copyExtensionSources,
  declareNotificationServiceExtension,
};

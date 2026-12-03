/**
 * Classifies a Gradle releaseRuntimeClasspath dump and the release APK's classes*.dex
 * entries. build.sh is the caller. A forbidden hit means the APK must not be copied out
 * as a free-software build.
 */

const fs = require('node:fs');
const path = require('node:path');

/** Group ids the release graph must not contain. A match is the id, or the id plus a dot. */
const FORBIDDEN_GROUP_TOKENS = [
  'com.google.firebase',
  'com.google.android.gms',
  'com.google.android.play',
  'com.google.mlkit',
  'com.google.ads',
  'com.android.billingclient',
  'io.github.hyochan.openiap',
];

/** Printed when present. Absence is also success. */
const NOTED_GROUP_TOKEN = 'com.android.installreferrer';

const CRASHLYTICS_TOKEN = 'crashlytics';

/** Dalvik type-descriptor prefixes, in report order. A dotted manifest name does not match. */
const FORBIDDEN_DEX_PREFIXES = [
  'Lcom/google/firebase/',
  'Lcom/google/android/gms/',
  'Lcom/google/android/play/',
  'Lcom/google/mlkit/',
  'Lcom/google/ads/',
  'Lcom/android/billingclient/',
  'Lio/github/hyochan/openiap/',
  'Lcom/crashlytics/',
];

const NOTED_DEX_PREFIXES = ['Lcom/android/installreferrer/'];

const AUTO_APPLICATION_DESCRIPTOR = 'com.google.android.gms.car.application';

const PLAY_SERVICES_MANIFEST_TOKEN = 'com.google.android.gms';

const DEX_FILE_NAME = /^classes\d*\.dex$/;

const KNOWN_FLAGS = new Set([
  '--gradle-text',
  '--dex-dir',
  '--manifest-xml',
  '--prebuilt-count',
  '--json',
]);

/**
 * @typedef {'forbidden' | 'noted' | 'ok'} MavenCoordinateClass
 */

/**
 * @typedef {{
 *   configuration: 'releaseRuntimeClasspath',
 *   forbidden: string[],
 *   noted: string[],
 *   dexForbidden: string[],
 *   dexNoted: string[],
 *   manifestForbidden: string[],
 *   prebuiltExpoMavenRepos: number,
 * }} DependencyScanReport
 */

/**
 * @param {string} group
 * @param {string} token
 * @returns {boolean}
 */
const groupMatchesToken = (group, token) => group === token || group.startsWith(`${token}.`);

/**
 * @param {string} token
 * @returns {string}
 */
const stripGradleResolutionMarker = (token) => {
  if (token.endsWith('(*)') || token.endsWith('(c)')) {
    return token.slice(0, -3);
  }
  return token;
};

/**
 * One Maven triple from a dependency-tree line. Project lines are not coordinates.
 * A `->` line reports the resolved version. A version that does not start with a digit is ignored.
 * @param {string} line
 * @returns {string | null}
 */
const mavenCoordinateFromLine = (line) => {
  if (line.includes('project :')) {
    return null;
  }
  const match = /(?:^|\s)([A-Za-z0-9_.-]+):([A-Za-z0-9_.-]+):([^\s]+)/.exec(line);
  if (match === null) {
    return null;
  }
  const group = match[1];
  const artifact = match[2];
  const requested = match[3];
  if (group === undefined || artifact === undefined || requested === undefined) {
    return null;
  }
  let version = requested;
  const arrow = line.indexOf('->');
  if (arrow !== -1) {
    const after = line.slice(arrow + 2).trim();
    const resolved = after.split(/\s+/)[0];
    if (resolved === undefined || resolved.length === 0) {
      return null;
    }
    version = resolved;
  }
  version = stripGradleResolutionMarker(version);
  if (!/^[0-9]/.test(version)) {
    return null;
  }
  return `${group}:${artifact}:${version}`;
};

/**
 * @param {string} text
 * @returns {{ graphHeaderFound: boolean, coordinates: string[] }}
 */
const parseGradleDependencyText = (text) => {
  const graphHeaderFound = text.includes('releaseRuntimeClasspath');
  /** @type {Set<string>} */
  const coordinates = new Set();
  for (const rawLine of text.split('\n')) {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
    const coordinate = mavenCoordinateFromLine(line);
    if (coordinate !== null) {
      coordinates.add(coordinate);
    }
  }
  return {
    graphHeaderFound,
    coordinates: [...coordinates].sort(),
  };
};

/**
 * @param {string} coordinate
 * @returns {MavenCoordinateClass}
 */
const classifyMavenCoordinate = (coordinate) => {
  const firstColon = coordinate.indexOf(':');
  const secondColon = coordinate.indexOf(':', firstColon + 1);
  if (firstColon <= 0 || secondColon <= firstColon) {
    return 'ok';
  }
  const group = coordinate.slice(0, firstColon);
  const artifact = coordinate.slice(firstColon + 1, secondColon);
  const crashlytics = group.includes(CRASHLYTICS_TOKEN) || artifact.includes(CRASHLYTICS_TOKEN);
  if (crashlytics || FORBIDDEN_GROUP_TOKENS.some((token) => groupMatchesToken(group, token))) {
    return 'forbidden';
  }
  if (groupMatchesToken(group, NOTED_GROUP_TOKEN)) {
    return 'noted';
  }
  return 'ok';
};

/**
 * @param {Buffer | Uint8Array} buffer
 * @param {string} prefix
 * @returns {boolean}
 */
const bufferIncludesAscii = (buffer, prefix) => {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  return bytes.indexOf(Buffer.from(prefix, 'ascii')) !== -1;
};

/**
 * A prefix counts when its ASCII bytes sit inside one buffer. Dex files are not decoded,
 * and a prefix split across buffers does not count.
 * @param {Array<Buffer | Uint8Array>} buffers
 * @returns {{ forbidden: string[], noted: string[] }}
 */
const scanDexBuffers = (buffers) => ({
  forbidden: FORBIDDEN_DEX_PREFIXES.filter((prefix) =>
    buffers.some((buffer) => bufferIncludesAscii(buffer, prefix))
  ),
  noted: NOTED_DEX_PREFIXES.filter((prefix) =>
    buffers.some((buffer) => bufferIncludesAscii(buffer, prefix))
  ),
});

/**
 * The Android Auto descriptor is the one allowed Play Services string. Any other
 * `com.google.android.gms` text in the release manifest is forbidden.
 * @param {string} text
 * @returns {{ forbidden: string[] }}
 */
const scanManifestXml = (text) => {
  const remainder = text.split(AUTO_APPLICATION_DESCRIPTOR).join('');
  if (remainder.includes(PLAY_SERVICES_MANIFEST_TOKEN)) {
    return { forbidden: [PLAY_SERVICES_MANIFEST_TOKEN] };
  }
  return { forbidden: [] };
};

/**
 * @param {{
 *   coordinates: string[],
 *   dexBuffers: Array<Buffer | Uint8Array>,
 *   manifestXml: string,
 *   prebuiltCount: number,
 * }} input
 * @returns {DependencyScanReport}
 */
const buildScanReport = ({ coordinates, dexBuffers, manifestXml, prebuiltCount }) => {
  /** @type {string[]} */
  const forbidden = [];
  /** @type {string[]} */
  const noted = [];
  for (const coordinate of coordinates) {
    const kind = classifyMavenCoordinate(coordinate);
    if (kind === 'forbidden') {
      forbidden.push(coordinate);
    } else if (kind === 'noted') {
      noted.push(coordinate);
    }
  }
  forbidden.sort();
  noted.sort();
  const dex = scanDexBuffers(dexBuffers);
  const manifest = scanManifestXml(manifestXml);
  return {
    configuration: 'releaseRuntimeClasspath',
    forbidden,
    noted,
    dexForbidden: dex.forbidden,
    dexNoted: dex.noted,
    manifestForbidden: manifest.forbidden,
    prebuiltExpoMavenRepos: prebuiltCount,
  };
};

/**
 * @param {string[]} items
 * @returns {string}
 */
const formatList = (items) => (items.length === 0 ? '(none)' : items.join(', '));

/**
 * @param {DependencyScanReport} report
 * @param {boolean} failed
 */
const printReport = (report, failed) => {
  const lines = [
    'dependency scan: releaseRuntimeClasspath',
    `forbidden: ${formatList(report.forbidden)}`,
    `noted: ${formatList(report.noted)}`,
    `dex forbidden: ${formatList(report.dexForbidden)}`,
    `dex noted: ${formatList(report.dexNoted)}`,
    `manifest forbidden: ${formatList(report.manifestForbidden)}`,
    `prebuilt Expo local-maven-repo directories: ${report.prebuiltExpoMavenRepos}`,
  ];
  fs.writeSync(failed ? 2 : 1, `${lines.join('\n')}\n`);
};

/**
 * @param {string} message
 * @returns {never}
 */
const usageError = (message) => {
  process.stderr.write(`Error: ${message}\n`);
  process.exit(1);
};

/**
 * @param {string[]} argv
 * @param {string} flag
 * @returns {string | null}
 */
const flagValue = (argv, flag) => {
  const index = argv.indexOf(flag);
  if (index === -1) {
    return null;
  }
  const value = argv[index + 1];
  if (value === undefined || value.startsWith('--')) {
    return null;
  }
  return value;
};

/**
 * @param {string} filePath
 * @param {string} label
 * @returns {string}
 */
const readText = (filePath, label) => {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    usageError(`${label} is missing (${filePath}).`);
  }
  return fs.readFileSync(filePath, 'utf8');
};

/**
 * @param {string} value
 * @returns {number | null}
 */
const parsePrebuiltCount = (value) => {
  if (!/^[0-9]+$/.test(value)) {
    return null;
  }
  const count = Number(value);
  if (!Number.isSafeInteger(count)) {
    return null;
  }
  return count;
};

/**
 * @param {string} dexDir
 * @returns {{ found: boolean, buffers: Buffer[] }}
 */
const readDexDir = (dexDir) => {
  if (!fs.existsSync(dexDir) || !fs.statSync(dexDir).isDirectory()) {
    return { found: false, buffers: [] };
  }
  const names = fs
    .readdirSync(dexDir)
    .filter((name) => DEX_FILE_NAME.test(name))
    .sort();
  if (names.length === 0) {
    return { found: false, buffers: [] };
  }
  return {
    found: true,
    buffers: names.map((name) => fs.readFileSync(path.join(dexDir, name))),
  };
};

/**
 * @param {string[]} argv
 */
const runCli = (argv) => {
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === undefined || !token.startsWith('--')) {
      continue;
    }
    if (!KNOWN_FLAGS.has(token)) {
      usageError(`unknown flag ${token}.`);
    }
    index += 1;
  }

  const gradleTextPath = flagValue(argv, '--gradle-text');
  const dexDir = flagValue(argv, '--dex-dir');
  const manifestPath = flagValue(argv, '--manifest-xml');
  const prebuiltRaw = flagValue(argv, '--prebuilt-count');
  const jsonPath = flagValue(argv, '--json');
  if (
    gradleTextPath === null ||
    dexDir === null ||
    manifestPath === null ||
    prebuiltRaw === null ||
    jsonPath === null
  ) {
    usageError(
      'usage: scanDependencies.js --gradle-text <path> --dex-dir <path> ' +
        '--manifest-xml <path> --prebuilt-count <n> --json <path>'
    );
  }

  const prebuiltCount = parsePrebuiltCount(prebuiltRaw);
  if (prebuiltCount === null) {
    usageError(`--prebuilt-count must be a non-negative integer (got '${prebuiltRaw}').`);
  }

  const gradleText = readText(gradleTextPath, '--gradle-text');
  const manifestXml = readText(manifestPath, '--manifest-xml');
  const parsed = parseGradleDependencyText(gradleText);
  const dex = readDexDir(dexDir);
  const report = buildScanReport({
    coordinates: parsed.coordinates,
    dexBuffers: dex.buffers,
    manifestXml,
    prebuiltCount,
  });

  fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);

  const failed =
    !parsed.graphHeaderFound ||
    !dex.found ||
    report.forbidden.length > 0 ||
    report.dexForbidden.length > 0 ||
    report.manifestForbidden.length > 0;
  printReport(report, failed);
  process.exit(failed ? 1 : 0);
};

module.exports = {
  parseGradleDependencyText,
  classifyMavenCoordinate,
  scanDexBuffers,
  scanManifestXml,
  buildScanReport,
};

if (require.main === module) {
  runCli(process.argv.slice(2));
}

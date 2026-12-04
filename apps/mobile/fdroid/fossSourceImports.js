const fs = require('fs');
const path = require('path');

/**
 * Reports value imports and require calls that pull Firebase or expo-iap in from outside
 * the gate files. Reads source text. Does not build an APK.
 */

const FIREBASE_PREFIX = '@react-native-firebase' + '/';
const EXPO_IAP = 'expo-' + 'iap';
const PLAY_CLIENT = 'playBilling' + 'Client';
const STOREKIT_CLIENT = 'storekitBilling' + 'Client';

const FIREBASE_APP = FIREBASE_PREFIX + 'app';
const FIREBASE_MESSAGING = FIREBASE_PREFIX + 'messaging';

const FIREBASE_GATE = 'src/push/firebaseNativeModules.ts';
const PLAY_GATE = 'src/billing/' + PLAY_CLIENT + '.ts';
const STOREKIT_GATE = 'src/billing/' + STOREKIT_CLIENT + '.ts';
const CREATE_GATE = 'src/billing/createBillingClient.ts';

const SKIP_DIRECTORIES = new Set(['node_modules', 'android', 'ios', 'dist', '.expo', 'coverage']);

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);

const CLIENT_SPECIFIER = new RegExp(
  '^(?:[\\w.@~-]+/)*(?:' + PLAY_CLIENT + '|' + STOREKIT_CLIENT + ')(?:\\.(?:js|ts|tsx))?$'
);

/**
 * @typedef {'import' | 'require' | 'dynamic-import'} SourceImportKind
 */

/**
 * @typedef {{ file: string, specifier: string, kind: SourceImportKind }} SourceImportFinding
 */

/**
 * Drops line and block comments. Strings stay, so a specifier written inside a string is still
 * visible. Semicolons inside strings are replaced so a later split on `;` stays on statements.
 * @param {string} source
 * @returns {string}
 */
const stripComments = (source) => {
  let out = '';
  let index = 0;
  /** @type {'code' | 'single' | 'double' | 'template' | 'line' | 'block'} */
  let mode = 'code';

  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    if (mode === 'line') {
      if (char === '\n') {
        mode = 'code';
        out += char;
      }
      index += 1;
      continue;
    }

    if (mode === 'block') {
      if (char === '*' && next === '/') {
        mode = 'code';
        index += 2;
        continue;
      }
      if (char === '\n') {
        out += char;
      }
      index += 1;
      continue;
    }

    if (mode === 'single' || mode === 'double' || mode === 'template') {
      const closer = mode === 'single' ? "'" : mode === 'double' ? '"' : '`';
      if (char === '\\') {
        out += char;
        if (next !== undefined) {
          out += next;
          index += 2;
          continue;
        }
        index += 1;
        continue;
      }
      if (char === ';') {
        out += '\u0000';
        index += 1;
        continue;
      }
      out += char;
      if (char === closer) {
        mode = 'code';
      }
      index += 1;
      continue;
    }

    if (char === '/' && next === '/') {
      mode = 'line';
      index += 2;
      continue;
    }
    if (char === '/' && next === '*') {
      mode = 'block';
      index += 2;
      continue;
    }
    if (char === "'") {
      mode = 'single';
      out += char;
      index += 1;
      continue;
    }
    if (char === '"') {
      mode = 'double';
      out += char;
      index += 1;
      continue;
    }
    if (char === '`') {
      mode = 'template';
      out += char;
      index += 1;
      continue;
    }

    out += char;
    index += 1;
  }

  return out;
};

/**
 * @param {string} relativePath
 * @returns {string}
 */
const normalizeFile = (relativePath) => relativePath.split('\\').join('/');

/**
 * @param {string} specifier
 * @returns {boolean}
 */
const isClientSpecifier = (specifier) => CLIENT_SPECIFIER.test(specifier);

/**
 * @param {string} specifier
 * @returns {boolean}
 */
const isWatchedSpecifier = (specifier) => {
  if (specifier === EXPO_IAP) {
    return true;
  }
  if (specifier.startsWith(FIREBASE_PREFIX)) {
    return true;
  }
  return isClientSpecifier(specifier);
};

/**
 * @param {string} file
 * @param {string} specifier
 * @param {SourceImportKind} kind
 * @returns {boolean}
 */
const isAllowed = (file, specifier, kind) => {
  if (
    file === FIREBASE_GATE &&
    kind === 'require' &&
    (specifier === FIREBASE_APP || specifier === FIREBASE_MESSAGING)
  ) {
    return true;
  }
  if (
    (file === PLAY_GATE || file === STOREKIT_GATE) &&
    kind === 'import' &&
    specifier === EXPO_IAP
  ) {
    return true;
  }
  if (file === CREATE_GATE && kind === 'dynamic-import' && isClientSpecifier(specifier)) {
    return true;
  }
  return false;
};

/**
 * @param {string} statement
 * @returns {string[]}
 */
const staticSpecifiers = (statement) => {
  /** @type {string[]} */
  const specifiers = [];
  const pattern = /\bfrom\s+(['"])([^'"]+)\1/g;
  for (const match of statement.matchAll(pattern)) {
    const index = match.index;
    const specifier = match[2];
    if (typeof index !== 'number' || typeof specifier !== 'string') {
      continue;
    }
    const before = statement.slice(0, index);
    if (/\bimport\s+type\b/.test(before) || /\bexport\s+type\b/.test(before)) {
      continue;
    }
    specifiers.push(specifier);
  }
  return specifiers;
};

/**
 * @param {string} text
 * @param {RegExp} pattern
 * @returns {string[]}
 */
const capturedSpecifiers = (text, pattern) => {
  /** @type {string[]} */
  const specifiers = [];
  for (const match of text.matchAll(pattern)) {
    const specifier = match[2];
    if (typeof specifier === 'string') {
      specifiers.push(specifier);
    }
  }
  return specifiers;
};

/**
 * @param {SourceImportFinding} left
 * @param {SourceImportFinding} right
 * @returns {number}
 */
const compareFindings = (left, right) => {
  if (left.file !== right.file) {
    return left.file < right.file ? -1 : 1;
  }
  if (left.specifier !== right.specifier) {
    return left.specifier < right.specifier ? -1 : 1;
  }
  if (left.kind !== right.kind) {
    return left.kind < right.kind ? -1 : 1;
  }
  return 0;
};

/**
 * @param {string} relativePath
 * @param {string} source
 * @returns {SourceImportFinding[]}
 */
const classifySource = (relativePath, source) => {
  const file = normalizeFile(relativePath);
  const stripped = stripComments(source);
  /** @type {SourceImportFinding[]} */
  const findings = [];

  /**
   * @param {string} specifier
   * @param {SourceImportKind} kind
   */
  const push = (specifier, kind) => {
    if (!isWatchedSpecifier(specifier) || isAllowed(file, specifier, kind)) {
      return;
    }
    findings.push({ file, specifier, kind });
  };

  for (const statement of stripped.split(';')) {
    for (const specifier of staticSpecifiers(statement)) {
      push(specifier, 'import');
    }
  }

  const requirePattern = /\brequire\s*\(\s*(['"])([^'"]+)\1\s*\)/g;
  for (const specifier of capturedSpecifiers(stripped, requirePattern)) {
    push(specifier, 'require');
  }

  const dynamicPattern = /\bimport\(\s*(['"])([^'"]+)\1\s*\)/g;
  for (const specifier of capturedSpecifiers(stripped, dynamicPattern)) {
    push(specifier, 'dynamic-import');
  }

  findings.sort(compareFindings);
  return findings;
};

/**
 * @param {string} mobileRoot
 * @returns {SourceImportFinding[]}
 */
const findForbiddenSourceImports = (mobileRoot) => {
  /** @type {SourceImportFinding[]} */
  const findings = [];

  /**
   * @param {string} directory
   */
  const visit = (directory) => {
    const entries = fs.readdirSync(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (SKIP_DIRECTORIES.has(entry.name)) {
          continue;
        }
        visit(path.join(directory, entry.name));
        continue;
      }
      if (!entry.isFile()) {
        continue;
      }
      const extension = path.extname(entry.name);
      if (!SOURCE_EXTENSIONS.has(extension)) {
        continue;
      }
      const absolutePath = path.join(directory, entry.name);
      const relativePath = path.relative(mobileRoot, absolutePath).split(path.sep).join('/');
      const source = fs.readFileSync(absolutePath, 'utf8');
      findings.push(...classifySource(relativePath, source));
    }
  };

  visit(mobileRoot);
  findings.sort(compareFindings);
  return findings;
};

module.exports = {
  classifySource,
  findForbiddenSourceImports,
};

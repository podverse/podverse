import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

type SourceImportKind = 'import' | 'require' | 'dynamic-import';

type SourceImportFinding = {
  file: string;
  specifier: string;
  kind: SourceImportKind;
};

type ClassifySource = (relativePath: string, source: string) => SourceImportFinding[];

type FindForbiddenSourceImports = (mobileRoot: string) => SourceImportFinding[];

// createRequire returns an untyped module. The assertion matches module.exports.
const { classifySource, findForbiddenSourceImports } = require('./fossSourceImports') as {
  classifySource: ClassifySource;
  findForbiddenSourceImports: FindForbiddenSourceImports;
};

const mobileRoot = path.join(__dirname, '..');
const playClientFile = 'src/billing/' + ('playBilling' + 'Client') + '.ts';
const playClientSource = readFileSync(path.join(mobileRoot, playClientFile), 'utf8');
const createClientFile = 'src/billing/createBillingClient.ts';
const firebaseGateFile = 'src/push/firebaseNativeModules.ts';

describe('free-software source import boundary', () => {
  it('accepts the app tree', () => {
    expect(findForbiddenSourceImports(mobileRoot)).toEqual([]);
  });

  it('accepts a value import of expo-iap in the Play client file', () => {
    expect(classifySource(playClientFile, playClientSource)).toEqual([]);
  });

  it('rejects that same import from any other path', () => {
    expect(classifySource('src/screens/Bogus.tsx', playClientSource)).toEqual([
      {
        file: 'src/screens/Bogus.tsx',
        specifier: 'expo-' + 'iap',
        kind: 'import',
      },
    ]);
  });

  it('accepts a type-only import anywhere', () => {
    const source = "import type { Purchase } from '" + ('expo-' + 'iap') + "';";
    expect(classifySource('src/billing/normalizeStorePurchase.ts', source)).toEqual([]);
  });

  it('rejects a require of Firebase outside the gate file', () => {
    const source = "require('" + ('@react-native-firebase' + '/app') + "');";
    expect(classifySource('src/push/fcmTransport.ts', source)).toEqual([
      {
        file: 'src/push/fcmTransport.ts',
        specifier: '@react-native-firebase' + '/app',
        kind: 'require',
      },
    ]);
  });

  it('rejects a static Firebase import inside the gate file', () => {
    const source = "import app from '" + ('@react-native-firebase' + '/app') + "';";
    expect(classifySource(firebaseGateFile, source)).toEqual([
      {
        file: firebaseGateFile,
        specifier: '@react-native-firebase' + '/app',
        kind: 'import',
      },
    ]);
  });

  it('rejects a static import of the Play client', () => {
    const source =
      "import { createPlayBillingClient } from './" + ('playBilling' + 'Client') + "';";
    const specifier = './' + ('playBilling' + 'Client');
    expect(classifySource(createClientFile, source)).toEqual([
      {
        file: createClientFile,
        specifier,
        kind: 'import',
      },
    ]);
  });

  it('accepts a dynamic import of the Play client from createBillingClient', () => {
    const source = "await import('./" + ('playBilling' + 'Client') + "');";
    expect(classifySource(createClientFile, source)).toEqual([]);
  });

  it('rejects that dynamic import from any other file', () => {
    const source = "await import('./" + ('playBilling' + 'Client') + "');";
    const specifier = './' + ('playBilling' + 'Client');
    expect(classifySource('src/billing/other.ts', source)).toEqual([
      {
        file: 'src/billing/other.ts',
        specifier,
        kind: 'dynamic-import',
      },
    ]);
  });

  it('ignores a string that only names the package', () => {
    const source = "const names = ['" + ('@react-native-firebase' + '/app') + "'];";
    expect(classifySource('fossNativeModules.js', source)).toEqual([]);
  });
});

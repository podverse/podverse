import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const patchNamePattern = /^expo-notifications\+(.+)\.patch$/;

const readPatchNames = (): string[] => {
  return readdirSync(path.join(__dirname, 'patches')).filter((name) => patchNamePattern.test(name));
};

const singlePatchName = (): string => {
  const names = readPatchNames();
  expect(names).toHaveLength(1);
  const patchName = names[0];
  if (patchName === undefined) {
    throw new Error('expected one expo-notifications patch');
  }
  return patchName;
};

describe('free-software expo-notifications patch', () => {
  it('targets the expo-notifications version in package-lock.json', () => {
    const patchName = singlePatchName();
    const match = patchNamePattern.exec(patchName);
    const patchVersion = match?.[1];
    if (patchVersion === undefined) {
      throw new Error(`patch name ${patchName} has no version`);
    }

    const parsed: unknown = JSON.parse(
      readFileSync(path.join(__dirname, '..', 'package-lock.json'), 'utf8')
    );
    if (!isRecord(parsed)) {
      throw new Error('package-lock.json is not an object');
    }
    const packages = parsed.packages;
    if (!isRecord(packages)) {
      throw new Error('package-lock.json has no packages object');
    }
    const entry = packages['node_modules/expo-notifications'];
    if (!isRecord(entry) || typeof entry.version !== 'string') {
      throw new Error('package-lock.json has no expo-notifications version');
    }
    expect(entry.version).toBe(patchVersion);
  });

  it('removes firebase-messaging and adds no Google library', () => {
    const patchName = singlePatchName();
    const lines = readFileSync(path.join(__dirname, 'patches', patchName), 'utf8').split('\n');
    expect(
      lines.some(
        (line) => line.startsWith('-') && line.includes('com.google.firebase:firebase-messaging')
      )
    ).toBe(true);
    expect(
      lines.some((line) => line.startsWith('-') && line.includes('ExpoFirebaseMessagingService'))
    ).toBe(true);
    expect(
      lines.some(
        (line) =>
          line.startsWith('+') &&
          (line.includes('com.google.firebase') || line.includes('com.google.android.gms'))
      )
    ).toBe(false);
  });
});

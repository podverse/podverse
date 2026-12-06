import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { parseRemoteThemePack } from './customThemes.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../../../../..');
const tokensCssPath = path.join(
  repoRoot,
  'node_modules/@podverse/org-tokens/dist/css/tokens.css'
);
const operatorSamplePath = path.join(
  repoRoot,
  'docs/operations/branding/custom-themes.operator-sample.json'
);

function readThemeCssVariableKeysFromOrgTokens(): string[] {
  const css = readFileSync(tokensCssPath, 'utf8');
  const start = css.indexOf("[data-ui-theme='dark']");
  const end = css.indexOf("[data-ui-theme='light']");
  const darkSection = css.slice(start, end);
  const keys = [...darkSection.matchAll(/^\s+(--[a-z-]+):/gm)]
    .map((match) => match[1])
    .filter((key): key is string => key !== undefined);
  return [...new Set(keys)];
}

describe('customThemes operator sample', () => {
  it('parses and includes every theme CSS variable from @podverse/org-tokens', () => {
    const expectedKeys = readThemeCssVariableKeysFromOrgTokens();
    expect(expectedKeys.length).toBeGreaterThan(0);

    const rawJson: unknown = JSON.parse(readFileSync(operatorSamplePath, 'utf8'));
    const parsedPack = parseRemoteThemePack(rawJson);
    expect(parsedPack).toBeDefined();
    if (parsedPack === undefined) {
      return;
    }

    expect(parsedPack.themes).toHaveLength(3);

    for (const theme of parsedPack.themes) {
      const actualKeys = Object.keys(theme.cssVariables).sort();
      expect(actualKeys).toEqual([...expectedKeys].sort());
    }
  });
});

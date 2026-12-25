import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

const fossAutolinkingModule: {
  applyFossExpoAutolinkingExcludes: (contents: string) => string;
} = require('./fossAutolinking');
const { applyFossExpoAutolinkingExcludes } = fossAutolinkingModule;

const SETTINGS_GRADLE = `plugins {
  id("com.facebook.react.settings")
  id("expo-autolinking-settings")
}
expoAutolinking.useExpoModules()

rootProject.name = 'Podverse Next'

include ':app'
`;

describe('applyFossExpoAutolinkingExcludes', () => {
  it('excludes expo-iap before useExpoModules', () => {
    const result = applyFossExpoAutolinkingExcludes(SETTINGS_GRADLE);
    expect(result).toContain(
      'expoAutolinking.exclude = ["expo-iap"]\nexpoAutolinking.useExpoModules()'
    );
  });

  it('is idempotent', () => {
    const once = applyFossExpoAutolinkingExcludes(SETTINGS_GRADLE);
    expect(applyFossExpoAutolinkingExcludes(once)).toBe(once);
  });

  it('fails clearly when the generated template changes', () => {
    expect(() => applyFossExpoAutolinkingExcludes('plugins {}')).toThrow(/useExpoModules/);
  });
});

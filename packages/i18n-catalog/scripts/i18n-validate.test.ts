import fs from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { writeJsonFile } from './catalog-json.js';
import { validateCatalog } from './i18n-validate.js';
import { createFixtureCatalog, type FixtureCatalog } from './test-fixtures.js';

describe('validateCatalog', () => {
  let fixture: FixtureCatalog | undefined;

  afterEach(() => {
    fixture?.cleanup();
    fixture = undefined;
  });

  it('accepts sparse override files, including empty objects', () => {
    fixture = createFixtureCatalog({
      consumerOverrides: {
        'el-GR': {
          media_player: {
            auto_queue: 'Αυτόματη ουρά',
          },
        },
      },
    });

    expect(validateCatalog(fixture.packageRoot)).toEqual([]);
  });

  it('rejects extra override keys, empty strings, and placeholder mismatches', () => {
    fixture = createFixtureCatalog();

    writeJsonFile(path.join(fixture.packageRoot, 'consumer/overrides/es.json'), {
      media_player: {
        auto_queue: '',
        unknown_key: 'Nope',
      },
    });
    writeJsonFile(path.join(fixture.packageRoot, 'consumer/originals/fr.json'), {
      media_player: {
        auto_queue: 'File automatique',
        items: '{count, plural, one {# élément} other {# éléments}} extra {name}',
      },
    });

    const errors = validateCatalog(fixture.packageRoot);
    const types = errors.map((error) => error.type);
    expect(types).toContain('empty_override');
    expect(types).toContain('override_key_mismatch');
    expect(types).toContain('placeholder_mismatch');
  });

  it('accepts locale CLDR plural categories and rejects categories that locale does not use', () => {
    fixture = createFixtureCatalog({
      extraConsumerOriginals: {
        lt: {
          media_player: {
            auto_queue: 'Automatinė eilė',
            items:
              '{count, plural, one {# elementas} few {# elementai} many {# elemento} other {# elementų}}',
          },
        },
        ja: {
          media_player: {
            auto_queue: '自動キュー',
            items: '{count, plural, other {# 件}}',
          },
        },
      },
    });

    expect(validateCatalog(fixture.packageRoot)).toEqual([]);

    writeJsonFile(path.join(fixture.packageRoot, 'consumer/originals/ja.json'), {
      media_player: {
        auto_queue: '自動キュー',
        items: '{count, plural, few {# 件} other {# 件}}',
      },
    });

    const errors = validateCatalog(fixture.packageRoot);
    expect(errors.some((error) => error.type === 'placeholder_mismatch')).toBe(true);
  });

  it('rejects a missing rich-text tag, a new URL, and dangerous markup', () => {
    fixture = createFixtureCatalog();

    writeJsonFile(path.join(fixture.packageRoot, 'consumer/originals/es.json'), {
      media_player: {
        auto_queue: 'Ver <link>cola automática</link>',
        items: '{count, plural, one {# elemento} other {# elementos}}',
      },
    });
    writeJsonFile(path.join(fixture.packageRoot, 'consumer/overrides/fr.json'), {
      media_player: {
        auto_queue: 'File automatique https://evil.example',
      },
    });
    writeJsonFile(path.join(fixture.packageRoot, 'shared/originals/de.json'), {
      language: {
        language: 'Sprache',
        greeting: 'javascript:alert(1)',
      },
    });

    const errors = validateCatalog(fixture.packageRoot);
    const types = errors.map((error) => error.type);
    expect(types).toContain('markup_mismatch');
    expect(errors.some((error) => error.message.includes('expected tags'))).toBe(true);
    expect(errors.some((error) => error.message.includes('adds a URL'))).toBe(true);
    expect(errors.some((error) => error.message.includes('javascript URL'))).toBe(true);
  });

  it('rejects an en-US override file', () => {
    fixture = createFixtureCatalog();
    fs.mkdirSync(path.join(fixture.packageRoot, 'shared/overrides'), { recursive: true });
    writeJsonFile(path.join(fixture.packageRoot, 'shared/overrides/en-US.json'), {});

    const errors = validateCatalog(fixture.packageRoot);
    expect(errors.some((error) => error.type === 'unexpected_file')).toBe(true);
  });
});

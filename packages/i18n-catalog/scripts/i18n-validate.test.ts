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

  it('rejects an en-US override file', () => {
    fixture = createFixtureCatalog();
    fs.mkdirSync(path.join(fixture.packageRoot, 'shared/overrides'), { recursive: true });
    writeJsonFile(path.join(fixture.packageRoot, 'shared/overrides/en-US.json'), {});

    const errors = validateCatalog(fixture.packageRoot);
    expect(errors.some((error) => error.type === 'unexpected_file')).toBe(true);
  });
});

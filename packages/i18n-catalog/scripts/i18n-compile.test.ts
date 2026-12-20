import fs from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseJsonObject } from './catalog-json.js';
import { compileCatalog } from './i18n-compile.js';
import { createFixtureCatalog, type FixtureCatalog } from './test-fixtures.js';

describe('compileCatalog', () => {
  let fixture: FixtureCatalog | undefined;

  afterEach(() => {
    fixture?.cleanup();
    fixture = undefined;
  });

  it('lets a non-empty override win and leaves overrides untouched on disk', () => {
    fixture = createFixtureCatalog({
      consumerOverrides: {
        'el-GR': {
          media_player: {
            auto_queue: 'Αυτόματη ουρά',
          },
        },
      },
    });

    const overridesPath = path.join(fixture.packageRoot, 'consumer/overrides/el-GR.json');
    const before = fs.readFileSync(overridesPath, 'utf8');

    compileCatalog({
      packageRoot: fixture.packageRoot,
      writeAppOutputs: false,
    });

    const compiled = parseJsonObject(
      path.join(fixture.packageRoot, 'consumer/compiled/el-GR.json')
    );
    expect(compiled).toEqual({
      media_player: {
        auto_queue: 'Αυτόματη ουρά',
        items: '{count, plural, one {# item} other {# items}}',
      },
    });
    expect(fs.readFileSync(overridesPath, 'utf8')).toBe(before);
  });

  it('falls back to originals when an override file is missing a key', () => {
    fixture = createFixtureCatalog();

    compileCatalog({
      packageRoot: fixture.packageRoot,
      writeAppOutputs: false,
    });

    const compiled = parseJsonObject(path.join(fixture.packageRoot, 'consumer/compiled/es.json'));
    expect(compiled).toEqual({
      media_player: {
        auto_queue: 'Auto Queue',
        items: '{count, plural, one {# item} other {# items}}',
      },
    });
  });
});

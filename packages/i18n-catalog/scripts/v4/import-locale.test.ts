import fs from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseJsonObject, valueAtPath, writeJsonFile } from '../catalog-json.js';
import { createFixtureCatalog, type FixtureCatalog } from '../test-fixtures.js';
import { importLocale } from './import-locale.js';

function writeArchive(
  packageRoot: string,
  locale: string,
  entries: Array<Record<string, string>>
): void {
  const archivePath = path.join(
    packageRoot,
    'archive/v4-human-translations/locales',
    `${locale}.json`
  );
  fs.mkdirSync(path.dirname(archivePath), { recursive: true });
  fs.writeFileSync(archivePath, `${JSON.stringify({ locale, entries }, null, 2)}\n`, 'utf8');
}

describe('importLocale', () => {
  let fixture: FixtureCatalog | undefined;

  afterEach(() => {
    fixture?.cleanup();
    fixture = undefined;
  });

  it('imports a normalized match with NextGen casing and skips a wrong-sense Clip', () => {
    fixture = createFixtureCatalog();
    writeJsonFile(path.join(fixture.packageRoot, 'consumer/originals/en-US.json'), {
      media_player: {
        auto_queue: 'Auto Queue',
        items: '{count, plural, one {# item} other {# items}}',
      },
      clip: { clip: 'Clip' },
      queue: { now_playing: 'Now Playing' },
    });
    writeJsonFile(path.join(fixture.packageRoot, 'consumer/originals/es.json'), {
      media_player: {
        auto_queue: 'Cola automática',
        items: '{count, plural, one {# elemento} other {# elementos}}',
      },
      clip: { clip: 'Clip' },
      queue: { now_playing: 'Reproduciendo ahora' },
    });
    writeArchive(fixture.packageRoot, 'es', [
      {
        component: 'podverse-rn',
        legacyKey: 'Now playing',
        englishSource: 'Now playing',
        value: 'reproduciendo ahora',
        source: 'Hosted Weblate podverse-rn',
        sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-rn/es/',
        weblateState: 'translated',
      },
      {
        component: 'podverse-rn',
        legacyKey: 'Clip',
        englishSource: 'Clip',
        value: 'Acortar',
        source: 'Hosted Weblate podverse-rn',
        sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-rn/es/',
        weblateState: 'translated',
      },
    ]);

    const result = importLocale({ packageRoot: fixture.packageRoot, locale: 'es' });
    const overrides = parseJsonObject(path.join(fixture.packageRoot, 'consumer/overrides/es.json'));
    expect(valueAtPath(overrides, 'queue.now_playing')).toBe('Reproduciendo ahora');
    expect(valueAtPath(overrides, 'clip.clip')).toBeUndefined();
    expect(result.decisions[0]?.kind).toBe('imported');
    expect(result.decisions[1]?.kind).toBe('skipped');
    const report = fs.readFileSync(result.reportPath, 'utf8');
    expect(report).toContain('translator review record');
    expect(report).toContain('v4 sense does not match the NextGen meaning');
  });

  it('does not write a media Replay string onto a billing Replay key', () => {
    fixture = createFixtureCatalog();
    writeJsonFile(path.join(fixture.packageRoot, 'management/originals/en-US.json'), {
      dashboard: { title: 'Dashboard' },
      billing: { events: { replay: 'Replay' } },
    });
    writeJsonFile(path.join(fixture.packageRoot, 'management/originals/es.json'), {
      dashboard: { title: 'Tablero' },
      billing: { events: { replay: 'Reenviar' } },
    });
    writeJsonFile(path.join(fixture.packageRoot, 'consumer/originals/en-US.json'), {
      media_player: {
        auto_queue: 'Auto Queue',
        items: '{count, plural, one {# item} other {# items}}',
      },
      clip: { replay: 'Replay Clip' },
    });
    writeJsonFile(path.join(fixture.packageRoot, 'consumer/originals/es.json'), {
      media_player: {
        auto_queue: 'Cola automática',
        items: '{count, plural, one {# elemento} other {# elementos}}',
      },
      clip: { replay: 'Volver a reproducir' },
    });
    writeArchive(fixture.packageRoot, 'es', [
      {
        component: 'podverse-rn',
        legacyKey: 'Replay Clip',
        englishSource: 'Replay',
        value: 'Volver a reproducir',
        source: 'Hosted Weblate podverse-rn',
        sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-rn/es/',
        weblateState: 'translated',
      },
    ]);

    importLocale({ packageRoot: fixture.packageRoot, locale: 'es' });
    const overrides = parseJsonObject(
      path.join(fixture.packageRoot, 'management/overrides/es.json')
    );
    expect(valueAtPath(overrides, 'billing.events.replay')).toBeUndefined();
  });

  it('keeps an existing override already on develop', () => {
    fixture = createFixtureCatalog({
      consumerOverrides: {
        es: { media_player: { auto_queue: 'Cola automática verificada' } },
      },
    });
    writeArchive(fixture.packageRoot, 'es', [
      {
        component: 'podverse-rn',
        legacyKey: 'Auto Queue',
        englishSource: 'Auto Queue',
        value: 'Cola automática',
        source: 'Hosted Weblate podverse-rn',
        sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-rn/es/',
        weblateState: 'translated',
      },
    ]);

    importLocale({ packageRoot: fixture.packageRoot, locale: 'es' });
    const overrides = parseJsonObject(path.join(fixture.packageRoot, 'consumer/overrides/es.json'));
    expect(valueAtPath(overrides, 'media_player.auto_queue')).toBe('Cola automática verificada');
  });
});

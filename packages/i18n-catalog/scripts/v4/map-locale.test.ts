import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { writeJsonFile } from '../catalog-json.js';
import { mapArchiveEntries, mapLocale, parseArchiveLocaleFile } from './map-locale.js';

describe('mapArchiveEntries', () => {
  it('maps a unique English source onto a NextGen key and preserves unmatched strings', () => {
    const rows = mapArchiveEntries(
      [
        {
          component: 'podverse-rn',
          legacyKey: 'Language',
          englishSource: 'Language',
          value: 'Langue',
          source: 'Hosted Weblate podverse-rn',
          sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-rn/fr/',
          weblateState: 'translated',
        },
        {
          component: 'podverse-web',
          legacyKey: 'Admin Tools',
          englishSource: 'Admin Tools',
          value: 'Outils admin',
          source: 'podverse-web develop',
          sourceUrl: 'https://github.com/podverse/podverse-web',
          weblateState: 'translated',
        },
      ],
      [{ layer: 'shared', key: 'language.language', english: 'Language' }]
    );

    expect(rows[0]?.nextGenKey).toBe('shared:language.language');
    expect(rows[0]?.matchKind).toBe('exact-english');
    expect(rows[1]?.nextGenKey).toBe('Preserved in archive (no NextGen equivalent)');
    expect(rows[1]?.matchKind).toBe('unmatched');
  });

  it('maps a case or punctuation difference and lists ambiguous candidates', () => {
    const rows = mapArchiveEntries(
      [
        {
          component: 'podverse-rn',
          legacyKey: 'Now playing',
          englishSource: 'Now playing',
          value: 'Lecture en cours',
          source: 'Hosted Weblate podverse-rn',
          sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-rn/fr/',
          weblateState: 'translated',
        },
        {
          component: 'podverse-rn',
          legacyKey: 'Find',
          englishSource: 'Find',
          value: 'Trouver',
          source: 'Hosted Weblate podverse-rn',
          sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-rn/fr/',
          weblateState: 'translated',
        },
        {
          component: 'podverse-rn',
          legacyKey: 'About',
          englishSource: 'About',
          value: 'À propos',
          source: 'Hosted Weblate podverse-rn',
          sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-rn/fr/',
          weblateState: 'translated',
        },
      ],
      [
        { layer: 'consumer', key: 'features.queue.now_playing', english: 'Now Playing' },
        { layer: 'consumer', key: 'search.find_us', english: 'Find Us' },
        { layer: 'consumer', key: 'info.about', english: 'About' },
        { layer: 'consumer', key: 'about.title', english: 'About' },
      ]
    );

    expect(rows[0]?.matchKind).toBe('normalized-english');
    expect(rows[0]?.nextGenKey).toBe('consumer:features.queue.now_playing');
    expect(rows[1]?.matchKind).toBe('unmatched');
    expect(rows[2]?.matchKind).toBe('ambiguous');
    expect(rows[2]?.candidates.map((candidate) => candidate.key)).toEqual([
      'info.about',
      'about.title',
    ]);
  });

  it('does not map a legacy key onto a different NextGen English label', () => {
    const rows = mapArchiveEntries(
      [
        {
          component: 'podverse-web',
          legacyKey: 'License',
          englishSource: 'Copylefted libre license',
          value: 'Licencia libre con copyleft',
          source: 'Hosted Weblate podverse-web',
          sourceUrl: 'https://hosted.weblate.org/projects/podverse/podverse-web/es/',
          weblateState: 'translated',
        },
      ],
      [{ layer: 'consumer', key: 'value.meta_boost.license_label', english: 'License:' }]
    );

    expect(rows[0]?.matchKind).toBe('unmatched');
  });
});

describe('mapLocale', () => {
  let packageRoot: string | undefined;

  afterEach(() => {
    if (packageRoot !== undefined) {
      fs.rmSync(packageRoot, { recursive: true, force: true });
      packageRoot = undefined;
    }
  });

  it('writes a provenance report from the archive locale file', () => {
    packageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'v4-map-locale-'));
    writeJsonFile(path.join(packageRoot, 'shared/originals/en-US.json'), {
      language: { language: 'Language' },
    });
    writeJsonFile(path.join(packageRoot, 'consumer/originals/en-US.json'), {});
    writeJsonFile(path.join(packageRoot, 'management/originals/en-US.json'), {});
    writeJsonFile(path.join(packageRoot, 'mobile/originals/en-US.json'), {});

    const archivePath = path.join(packageRoot, 'archive/v4-human-translations/locales/fr.json');
    fs.mkdirSync(path.dirname(archivePath), { recursive: true });
    fs.writeFileSync(
      archivePath,
      `${JSON.stringify(
        {
          locale: 'fr',
          entries: [
            {
              component: 'podverse-rn',
              legacyKey: 'Language',
              englishSource: 'Language',
              value: 'Langue',
              source: 'podverse-rn#2222',
              sourceUrl: 'https://github.com/podverse/podverse-rn/pull/2222',
              weblateState: 'pr',
            },
          ],
        },
        null,
        2
      )}\n`,
      'utf8'
    );

    const parsed = parseArchiveLocaleFile(archivePath);
    expect(parsed.entries).toHaveLength(1);

    const result = mapLocale({ packageRoot, locale: 'fr' });
    const report = fs.readFileSync(result.reportPath, 'utf8');
    expect(report).toContain('shared:language.language');
    expect(report).toContain('podverse-rn#2222');
  });
});

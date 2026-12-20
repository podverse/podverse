import { describe, expect, it } from 'vitest';

import { mergeTranslationKey, type TranslationCandidate } from './v4-archive-merge.js';
import { normalizeV4Locale } from './v4-locale-codes.js';

function candidate(
  partial: Partial<TranslationCandidate> & Pick<TranslationCandidate, 'value' | 'kind' | 'source'>
): TranslationCandidate {
  return {
    sourceUrl: 'https://example.test/source',
    weblateState:
      partial.kind === 'human-pr' ? 'pr' : partial.fuzzy === true ? 'fuzzy' : 'translated',
    fuzzy: false,
    ...partial,
  };
}

describe('normalizeV4Locale', () => {
  it('maps legacy v4 codes onto NextGen canonical locales', () => {
    expect(normalizeV4Locale('el')).toBe('el-GR');
    expect(normalizeV4Locale('nb_NO')).toBe('nb');
    expect(normalizeV4Locale('nb-NO')).toBe('nb');
    expect(normalizeV4Locale('pt_BR')).toBe('pt-BR');
    expect(normalizeV4Locale('en')).toBe('en-US');
  });
});

describe('mergeTranslationKey', () => {
  it('takes the only source that changed a key relative to develop', () => {
    const entry = mergeTranslationKey({
      component: 'podverse-rn',
      legacyKey: 'About',
      englishSource: 'About',
      developValue: 'À propos',
      candidates: [
        candidate({
          value: 'À propos',
          kind: 'weblate-live',
          source: 'Hosted Weblate podverse-rn',
        }),
        candidate({
          value: 'À propos de Podverse',
          kind: 'human-pr',
          source: 'podverse-rn#2222',
        }),
      ],
    });

    expect(entry?.value).toBe('À propos de Podverse');
    expect(entry?.source).toBe('podverse-rn#2222');
    expect(entry?.variants).toBeUndefined();
  });

  it('prefers a non-fuzzy human PR over a fuzzy Weblate edit and keeps both variants', () => {
    const entry = mergeTranslationKey({
      component: 'podverse-rn',
      legacyKey: 'Play',
      englishSource: 'Play',
      developValue: 'Lecture',
      candidates: [
        candidate({
          value: 'Lire',
          kind: 'weblate-live',
          source: 'Hosted Weblate podverse-rn',
          fuzzy: true,
          weblateState: 'fuzzy',
        }),
        candidate({
          value: 'Écouter',
          kind: 'human-pr',
          source: 'podverse-rn#2222',
        }),
      ],
    });

    expect(entry?.value).toBe('Écouter');
    expect(entry?.source).toBe('podverse-rn#2222');
    expect(entry?.variants).toHaveLength(2);
  });

  it('lets live Weblate win over the Weblate pull request head', () => {
    const entry = mergeTranslationKey({
      component: 'podverse-rn',
      legacyKey: 'Queue',
      englishSource: 'Queue',
      developValue: 'File',
      candidates: [
        candidate({
          value: "File d'attente",
          kind: 'weblate-pr',
          source: 'podverse-rn#2186',
        }),
        candidate({
          value: "Liste d'attente",
          kind: 'weblate-live',
          source: 'Hosted Weblate podverse-rn',
        }),
      ],
    });

    expect(entry?.value).toBe("Liste d'attente");
    expect(entry?.source).toBe('Hosted Weblate podverse-rn');
  });
});

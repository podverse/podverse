import type { i18n } from 'i18next';
import i18next from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';

import consumerDa from '../../../../packages/i18n-catalog/consumer/originals/da.json';
import consumerDe from '../../../../packages/i18n-catalog/consumer/originals/de.json';
import consumerElGR from '../../../../packages/i18n-catalog/consumer/originals/el-GR.json';
import consumerEnUS from '../../../../packages/i18n-catalog/consumer/originals/en-US.json';
import consumerEs from '../../../../packages/i18n-catalog/consumer/originals/es.json';
import consumerFr from '../../../../packages/i18n-catalog/consumer/originals/fr.json';
import consumerIa from '../../../../packages/i18n-catalog/consumer/originals/ia.json';
import consumerIt from '../../../../packages/i18n-catalog/consumer/originals/it.json';
import consumerJa from '../../../../packages/i18n-catalog/consumer/originals/ja.json';
import consumerLt from '../../../../packages/i18n-catalog/consumer/originals/lt.json';
import consumerNb from '../../../../packages/i18n-catalog/consumer/originals/nb.json';
import consumerNl from '../../../../packages/i18n-catalog/consumer/originals/nl.json';
import consumerOc from '../../../../packages/i18n-catalog/consumer/originals/oc.json';
import consumerPt from '../../../../packages/i18n-catalog/consumer/originals/pt.json';
import consumerPtBR from '../../../../packages/i18n-catalog/consumer/originals/pt-BR.json';
import consumerRu from '../../../../packages/i18n-catalog/consumer/originals/ru.json';
import consumerSv from '../../../../packages/i18n-catalog/consumer/originals/sv.json';
import consumerTa from '../../../../packages/i18n-catalog/consumer/originals/ta.json';
import consumerTr from '../../../../packages/i18n-catalog/consumer/originals/tr.json';
import mobileDa from '../../../../packages/i18n-catalog/mobile/originals/da.json';
import mobileDe from '../../../../packages/i18n-catalog/mobile/originals/de.json';
import mobileElGR from '../../../../packages/i18n-catalog/mobile/originals/el-GR.json';
import mobileEnUS from '../../../../packages/i18n-catalog/mobile/originals/en-US.json';
import mobileEs from '../../../../packages/i18n-catalog/mobile/originals/es.json';
import mobileFr from '../../../../packages/i18n-catalog/mobile/originals/fr.json';
import mobileIa from '../../../../packages/i18n-catalog/mobile/originals/ia.json';
import mobileIt from '../../../../packages/i18n-catalog/mobile/originals/it.json';
import mobileJa from '../../../../packages/i18n-catalog/mobile/originals/ja.json';
import mobileLt from '../../../../packages/i18n-catalog/mobile/originals/lt.json';
import mobileNb from '../../../../packages/i18n-catalog/mobile/originals/nb.json';
import mobileNl from '../../../../packages/i18n-catalog/mobile/originals/nl.json';
import mobileOc from '../../../../packages/i18n-catalog/mobile/originals/oc.json';
import mobilePt from '../../../../packages/i18n-catalog/mobile/originals/pt.json';
import mobilePtBR from '../../../../packages/i18n-catalog/mobile/originals/pt-BR.json';
import mobileRu from '../../../../packages/i18n-catalog/mobile/originals/ru.json';
import mobileSv from '../../../../packages/i18n-catalog/mobile/originals/sv.json';
import mobileTa from '../../../../packages/i18n-catalog/mobile/originals/ta.json';
import mobileTr from '../../../../packages/i18n-catalog/mobile/originals/tr.json';
import sharedDa from '../../../../packages/i18n-catalog/shared/originals/da.json';
import sharedDe from '../../../../packages/i18n-catalog/shared/originals/de.json';
import sharedElGR from '../../../../packages/i18n-catalog/shared/originals/el-GR.json';
import sharedEnUS from '../../../../packages/i18n-catalog/shared/originals/en-US.json';
import sharedEs from '../../../../packages/i18n-catalog/shared/originals/es.json';
import sharedFr from '../../../../packages/i18n-catalog/shared/originals/fr.json';
import sharedIa from '../../../../packages/i18n-catalog/shared/originals/ia.json';
import sharedIt from '../../../../packages/i18n-catalog/shared/originals/it.json';
import sharedJa from '../../../../packages/i18n-catalog/shared/originals/ja.json';
import sharedLt from '../../../../packages/i18n-catalog/shared/originals/lt.json';
import sharedNb from '../../../../packages/i18n-catalog/shared/originals/nb.json';
import sharedNl from '../../../../packages/i18n-catalog/shared/originals/nl.json';
import sharedOc from '../../../../packages/i18n-catalog/shared/originals/oc.json';
import sharedPt from '../../../../packages/i18n-catalog/shared/originals/pt.json';
import sharedPtBR from '../../../../packages/i18n-catalog/shared/originals/pt-BR.json';
import sharedRu from '../../../../packages/i18n-catalog/shared/originals/ru.json';
import sharedSv from '../../../../packages/i18n-catalog/shared/originals/sv.json';
import sharedTa from '../../../../packages/i18n-catalog/shared/originals/ta.json';
import sharedTr from '../../../../packages/i18n-catalog/shared/originals/tr.json';
import { buildOpmlRateLimitMessage } from '../lib/rateLimit/handleRateLimitMessage';
import { MOBILE_I18N_INTERPOLATION } from './i18nInitOptions';
import type { CatalogTree } from './icuPlurals';
import { expandIcuPlurals, parseIcuPlural } from './icuPlurals';

const CLIPS =
  '{count, plural, one {# of your clips now shows Content Removed.} other {# of your clips now show Content Removed.}}';

const CLIPS_ONE = '{count, number} of your clips now shows Content Removed.';
const CLIPS_OTHER = '{count, number} of your clips now show Content Removed.';

const UNSUPPORTED_PLURALS: ReadonlyArray<readonly [string, string]> = [
  ['select', '{count, select, one {a} other {b}}'],
  ['selectordinal', '{count, selectordinal, one {#st} other {#th}}'],
  ['exact selector', '{count, plural, =0 {none} one {#} other {#}}'],
  ['offset', '{count, plural, offset:1 one {#} other {#}}'],
  ['two plural blocks', '{count, plural, one {#} other {#}} {count, plural, one {#} other {#}}'],
  ['nested plural', '{count, plural, one {# {total, plural, one {#} other {#}}} other {#}}'],
  ['no other', '{count, plural, one {#}}'],
  ['unbalanced braces', '{count, plural, one {#} other {#}'],
  ['ICU quoting', "'{count, plural, one {#} other {#}}"],
];

const CATALOG_ORIGINALS: ReadonlyArray<readonly [string, CatalogTree]> = [
  ['shared en-US', sharedEnUS],
  ['shared es', sharedEs],
  ['shared fr', sharedFr],
  ['shared el-GR', sharedElGR],
  ['shared da', sharedDa],
  ['shared de', sharedDe],
  ['shared ia', sharedIa],
  ['shared it', sharedIt],
  ['shared ja', sharedJa],
  ['shared lt', sharedLt],
  ['shared nb', sharedNb],
  ['shared nl', sharedNl],
  ['shared oc', sharedOc],
  ['shared pt', sharedPt],
  ['shared pt-BR', sharedPtBR],
  ['shared ru', sharedRu],
  ['shared sv', sharedSv],
  ['shared ta', sharedTa],
  ['shared tr', sharedTr],
  ['consumer en-US', consumerEnUS],
  ['consumer es', consumerEs],
  ['consumer fr', consumerFr],
  ['consumer el-GR', consumerElGR],
  ['consumer da', consumerDa],
  ['consumer de', consumerDe],
  ['consumer ia', consumerIa],
  ['consumer it', consumerIt],
  ['consumer ja', consumerJa],
  ['consumer lt', consumerLt],
  ['consumer nb', consumerNb],
  ['consumer nl', consumerNl],
  ['consumer oc', consumerOc],
  ['consumer pt', consumerPt],
  ['consumer pt-BR', consumerPtBR],
  ['consumer ru', consumerRu],
  ['consumer sv', consumerSv],
  ['consumer ta', consumerTa],
  ['consumer tr', consumerTr],
  ['mobile en-US', mobileEnUS],
  ['mobile es', mobileEs],
  ['mobile fr', mobileFr],
  ['mobile el-GR', mobileElGR],
  ['mobile da', mobileDa],
  ['mobile de', mobileDe],
  ['mobile ia', mobileIa],
  ['mobile it', mobileIt],
  ['mobile ja', mobileJa],
  ['mobile lt', mobileLt],
  ['mobile nb', mobileNb],
  ['mobile nl', mobileNl],
  ['mobile oc', mobileOc],
  ['mobile pt', mobilePt],
  ['mobile pt-BR', mobilePtBR],
  ['mobile ru', mobileRu],
  ['mobile sv', mobileSv],
  ['mobile ta', mobileTa],
  ['mobile tr', mobileTr],
];

const RENDER_LOCALES = [
  'en-US',
  'es',
  'fr',
  'el-GR',
  'da',
  'de',
  'ia',
  'it',
  'ja',
  'lt',
  'nb',
  'nl',
  'oc',
  'pt',
  'pt-BR',
  'ru',
  'sv',
  'ta',
  'tr',
] as const;
const RENDER_COUNTS = [1, 2, 5, 21, 1000] as const;
const RENDER_KEYS = [
  'settings.advanced.clips',
  'settings.advanced.playlist_entries',
  'settings.opml.import_rate_limited_time',
] as const;

type TranslateFn = (key: string, values?: Record<string, string | number>) => string;

function isCatalogTree(value: unknown): value is CatalogTree {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function child(tree: CatalogTree, key: string): CatalogTree {
  const value = tree[key];
  if (!isCatalogTree(value)) {
    throw new Error(`Expected an object at ${key}`);
  }
  return value;
}

function translate(instance: i18n, locale: string): TranslateFn {
  const t = instance.getFixedT(locale);
  return (key, values) => {
    const options: {
      count?: number;
      minutes?: number;
      limit?: number;
      time?: string;
    } = {};
    if (values !== undefined) {
      if (typeof values.count === 'number') {
        options.count = values.count;
      }
      if (typeof values.minutes === 'number') {
        options.minutes = values.minutes;
      }
      if (typeof values.limit === 'number') {
        options.limit = values.limit;
      }
      if (typeof values.time === 'string') {
        options.time = values.time;
      }
    }
    const result = t(key, options);
    if (typeof result !== 'string') {
      throw new Error(`Expected a string for ${key}`);
    }
    return result;
  };
}

describe('parseIcuPlural', () => {
  it('expands plural branches and keeps text around the block', () => {
    expect(parseIcuPlural(CLIPS)).toEqual({
      kind: 'plural',
      base: CLIPS_OTHER,
      forms: {
        one: CLIPS_ONE,
        other: CLIPS_OTHER,
      },
    });

    const hours = parseIcuPlural('in {count, plural, one {# hour} other {# hours}}');
    expect(hours).toMatchObject({
      kind: 'plural',
      forms: {
        one: 'in {count, number} hour',
      },
    });

    const minutes = parseIcuPlural('{minutes, plural, one {# minute} other {# minutes}}');
    expect(minutes).toMatchObject({
      kind: 'plural',
      forms: {
        one: '{minutes, number} minute',
      },
    });
  });

  it('leaves plain strings, placeholders, and apostrophes untouched', () => {
    expect(parseIcuPlural('Hello')).toEqual({ kind: 'none' });
    expect(parseIcuPlural('Welcome to {brand_name}')).toEqual({ kind: 'none' });
    expect(parseIcuPlural("Can't")).toEqual({ kind: 'none' });
  });

  it.each(UNSUPPORTED_PLURALS)('rejects %s', (_label, value) => {
    expect(parseIcuPlural(value).kind).toBe('unsupported');
  });
});

describe('expandIcuPlurals', () => {
  it('writes suffix siblings and does not change the input', () => {
    const input: CatalogTree = {
      settings: {
        advanced: {
          clips: CLIPS,
        },
      },
    };
    const snapshot = structuredClone(input);
    const { tree, unsupportedKeys } = expandIcuPlurals(input);

    expect(input).toEqual(snapshot);
    expect(unsupportedKeys).toEqual([]);
    expect(child(child(tree, 'settings'), 'advanced')).toEqual({
      clips: CLIPS_OTHER,
      clips_one: CLIPS_ONE,
      clips_other: CLIPS_OTHER,
    });
  });

  it('leaves a key untouched when a plural suffix sibling already exists', () => {
    const input: CatalogTree = {
      clips: CLIPS,
      clips_one: 'already here',
    };
    const snapshot = structuredClone(input);
    const { tree, unsupportedKeys } = expandIcuPlurals(input);

    expect(input).toEqual(snapshot);
    expect(unsupportedKeys).toEqual(['clips']);
    expect(tree).toEqual({
      clips: CLIPS,
      clips_one: 'already here',
    });
  });

  it('reports a nested unsupported string by its dotted path', () => {
    const bad = '{count, select, one {a} other {b}}';
    const input: CatalogTree = {
      settings: {
        opml: {
          bad,
        },
      },
    };
    const { tree, unsupportedKeys } = expandIcuPlurals(input);

    expect(unsupportedKeys).toEqual(['settings.opml.bad']);
    expect(child(child(tree, 'settings'), 'opml')).toEqual({ bad });
  });
});

describe('catalog originals', () => {
  it.each(CATALOG_ORIGINALS)('%s has no ICU plural mobile cannot render', (_label, catalog) => {
    expect(expandIcuPlurals(catalog).unsupportedKeys).toEqual([]);
  });
});

describe('rendered plural strings', () => {
  let translator: i18n | undefined;

  beforeAll(async () => {
    const instance = i18next.createInstance();
    await instance.init({
      interpolation: MOBILE_I18N_INTERPOLATION,
      keySeparator: '.',
      nsSeparator: false,
      returnNull: false,
      lng: 'en-US',
      fallbackLng: 'en-US',
      resources: {
        da: { translation: expandIcuPlurals(consumerDa).tree },
        de: { translation: expandIcuPlurals(consumerDe).tree },
        'el-GR': { translation: expandIcuPlurals(consumerElGR).tree },
        'en-US': { translation: expandIcuPlurals(consumerEnUS).tree },
        es: { translation: expandIcuPlurals(consumerEs).tree },
        fr: { translation: expandIcuPlurals(consumerFr).tree },
        ia: { translation: expandIcuPlurals(consumerIa).tree },
        it: { translation: expandIcuPlurals(consumerIt).tree },
        ja: { translation: expandIcuPlurals(consumerJa).tree },
        lt: { translation: expandIcuPlurals(consumerLt).tree },
        nb: { translation: expandIcuPlurals(consumerNb).tree },
        nl: { translation: expandIcuPlurals(consumerNl).tree },
        oc: { translation: expandIcuPlurals(consumerOc).tree },
        pt: { translation: expandIcuPlurals(consumerPt).tree },
        'pt-BR': { translation: expandIcuPlurals(consumerPtBR).tree },
        ru: { translation: expandIcuPlurals(consumerRu).tree },
        sv: { translation: expandIcuPlurals(consumerSv).tree },
        ta: { translation: expandIcuPlurals(consumerTa).tree },
        tr: { translation: expandIcuPlurals(consumerTr).tree },
      },
    });
    translator = instance;
  });

  function tFor(locale: string): TranslateFn {
    if (translator === undefined) {
      throw new Error('i18next instance was not initialized');
    }
    return translate(translator, locale);
  }

  it('renders English clip and playlist counts', () => {
    const t = tFor('en-US');
    expect(t('settings.advanced.clips', { count: 1 })).toBe(
      '1 of your clips now shows Content Removed.'
    );
    expect(t('settings.advanced.clips', { count: 2 })).toBe(
      '2 of your clips now show Content Removed.'
    );
    expect(t('settings.advanced.playlist_entries', { count: 1 })).toBe(
      '1 of your playlist entries now shows Content Removed.'
    );
  });

  it('renders the OPML rate-limit message in English', () => {
    const t = tFor('en-US');
    expect(buildOpmlRateLimitMessage(100, 60, t)).toBe(
      'You can add up to 100 feeds per hour. To finish importing the rest, try again after 1 minute.'
    );
    expect(buildOpmlRateLimitMessage(100, 300, t).endsWith('after 5 minutes.')).toBe(true);
  });

  it('fills every plural placeholder for each locale and count', () => {
    for (const locale of RENDER_LOCALES) {
      const t = tFor(locale);
      for (const key of RENDER_KEYS) {
        for (const count of RENDER_COUNTS) {
          const rendered = t(key, { count, minutes: count });
          expect(rendered.includes('#')).toBe(false);
          expect(rendered.includes('{')).toBe(false);
          expect(rendered.includes('}')).toBe(false);
        }
      }
    }
  });

  it('renders the Greek OPML wait for three minutes', () => {
    const t = tFor('el-GR');
    expect(t('settings.opml.import_rate_limited_time', { count: 3, minutes: 3 })).toBe('3 λεπτά');
  });
});

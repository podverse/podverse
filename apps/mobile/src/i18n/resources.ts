import type { Resource } from 'i18next';

import da from '../../i18n/compiled/da.json';
import de from '../../i18n/compiled/de.json';
import elGR from '../../i18n/compiled/el-GR.json';
import enUS from '../../i18n/compiled/en-US.json';
import es from '../../i18n/compiled/es.json';
import fr from '../../i18n/compiled/fr.json';
import ia from '../../i18n/compiled/ia.json';
import itLocale from '../../i18n/compiled/it.json';
import ja from '../../i18n/compiled/ja.json';
import lt from '../../i18n/compiled/lt.json';
import nb from '../../i18n/compiled/nb.json';
import nl from '../../i18n/compiled/nl.json';
import oc from '../../i18n/compiled/oc.json';
import pt from '../../i18n/compiled/pt.json';
import ptBR from '../../i18n/compiled/pt-BR.json';
import ru from '../../i18n/compiled/ru.json';
import sv from '../../i18n/compiled/sv.json';
import ta from '../../i18n/compiled/ta.json';
import tr from '../../i18n/compiled/tr.json';
import type { CatalogTree } from './icuPlurals';
import { expandIcuPlurals } from './icuPlurals';

function translationResources(locale: string, catalog: CatalogTree): CatalogTree {
  const { tree, unsupportedKeys } = expandIcuPlurals(catalog);
  if (__DEV__ && unsupportedKeys.length > 0) {
    console.warn('[i18n] ICU strings mobile cannot render', locale, unsupportedKeys);
  }
  return tree;
}

export const MOBILE_I18N_RESOURCES: Resource = {
  da: {
    translation: translationResources('da', da),
  },
  de: {
    translation: translationResources('de', de),
  },
  'el-GR': {
    translation: translationResources('el-GR', elGR),
  },
  'en-US': {
    translation: translationResources('en-US', enUS),
  },
  es: {
    translation: translationResources('es', es),
  },
  fr: {
    translation: translationResources('fr', fr),
  },
  ia: {
    translation: translationResources('ia', ia),
  },
  it: {
    translation: translationResources('it', itLocale),
  },
  ja: {
    translation: translationResources('ja', ja),
  },
  lt: {
    translation: translationResources('lt', lt),
  },
  nb: {
    translation: translationResources('nb', nb),
  },
  nl: {
    translation: translationResources('nl', nl),
  },
  oc: {
    translation: translationResources('oc', oc),
  },
  pt: {
    translation: translationResources('pt', pt),
  },
  'pt-BR': {
    translation: translationResources('pt-BR', ptBR),
  },
  ru: {
    translation: translationResources('ru', ru),
  },
  sv: {
    translation: translationResources('sv', sv),
  },
  ta: {
    translation: translationResources('ta', ta),
  },
  tr: {
    translation: translationResources('tr', tr),
  },
};

/**
 * FormatJS ships no Occitan plural-rules pack. Occitan cardinals are `one` and `other`,
 * matching the locale plan. Register that pack so RelativeTimeFormat can format `oc`
 * without polyfilling `Intl.Locale`.
 */
type PluralRulesLocaleData = {
  data: {
    categories: { cardinal: string[]; ordinal: string[] };
    fn: (value: number | string) => string;
    pluralRanges: {
      cardinal: Record<string, string>;
      ordinal: Record<string, string>;
    };
  };
  locale: string;
};

type PluralRulesWithLocaleData = typeof Intl.PluralRules & {
  __addLocaleData: (data: PluralRulesLocaleData) => void;
};

function hasAddLocaleData(
  value: typeof Intl.PluralRules | undefined
): value is PluralRulesWithLocaleData {
  return (
    value !== undefined &&
    typeof (value as PluralRulesWithLocaleData).__addLocaleData === 'function'
  );
}

const ocPluralRules: PluralRulesLocaleData = {
  data: {
    categories: { cardinal: ['one', 'other'], ordinal: ['other'] },
    fn: (value) => {
      const numeric = typeof value === 'number' ? value : Number(value);
      return numeric === 1 ? 'one' : 'other';
    },
    pluralRanges: {
      cardinal: { one_other: 'other', other_one: 'other', other_other: 'other' },
      ordinal: {},
    },
  },
  locale: 'oc',
};

if (hasAddLocaleData(Intl.PluralRules)) {
  Intl.PluralRules.__addLocaleData(ocPluralRules);
}

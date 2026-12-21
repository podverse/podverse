export function localeForCasing(locale: string): string {
  if (locale === 'tr') {
    return 'tr';
  }
  return locale;
}

export function differsOnlyByCase(left: string, right: string, locale = 'en-US'): boolean {
  if (left === right) {
    return false;
  }
  const casingLocale = localeForCasing(locale);
  return left.toLocaleLowerCase(casingLocale) === right.toLocaleLowerCase(casingLocale);
}

export function sameIgnoringCase(left: string, right: string, locale = 'en-US'): boolean {
  const casingLocale = localeForCasing(locale);
  return left.toLocaleLowerCase(casingLocale) === right.toLocaleLowerCase(casingLocale);
}

export function applyNextGenCasing(
  v4Value: string,
  nextGenOriginal: string,
  locale = 'en-US'
): string {
  if (sameIgnoringCase(v4Value, nextGenOriginal, locale)) {
    return nextGenOriginal;
  }
  return v4Value;
}

import { extractMessageSignature, signaturesMatch } from '../placeholders.js';

const XML_TAG_PATTERN = /<\/?[A-Za-z][A-Za-z0-9]*>/g;

export function adaptLegacyPlaceholders(v4Value: string, nextGenEnglish: string): string {
  let adapted = v4Value.replaceAll(/\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g, '{$1}');
  const englishSignature = extractMessageSignature(nextGenEnglish);
  const placeholderNames = englishSignature.placeholders;
  if (adapted.includes('%s') && placeholderNames.length > 0) {
    let index = 0;
    adapted = adapted.replaceAll('%s', () => {
      const name = placeholderNames[index];
      index += 1;
      return name === undefined ? '%s' : `{${name}}`;
    });
  }
  return adapted;
}

export function xmlTags(message: string): string[] {
  return [...message.matchAll(XML_TAG_PATTERN)].map((match) => match[0]).sort();
}

export function placeholdersFit(
  nextGenEnglish: string,
  candidate: string,
  locale: string
): boolean {
  const englishSignature = extractMessageSignature(nextGenEnglish);
  const candidateSignature = extractMessageSignature(candidate);
  if (!signaturesMatch(englishSignature, candidateSignature, locale)) {
    return false;
  }
  const englishTags = xmlTags(nextGenEnglish);
  const candidateTags = xmlTags(candidate);
  if (englishTags.length !== candidateTags.length) {
    return false;
  }
  return englishTags.every((tag, index) => tag === candidateTags[index]);
}

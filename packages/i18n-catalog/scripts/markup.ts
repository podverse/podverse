const TAG_PATTERN = /<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s[^>]*)?>/g;
const URL_PATTERN = /https?:\/\/[^\s<>"'`]+/gi;
const DANGEROUS_PATTERNS: ReadonlyArray<{ type: string; pattern: RegExp }> = [
  { type: 'javascript URL', pattern: /javascript\s*:/i },
  { type: 'HTML data URL', pattern: /data\s*:\s*text\/html/i },
  { type: 'event handler', pattern: /\bon[a-z]+\s*=/i },
  { type: 'script tag', pattern: /<\s*script\b/i },
];

function sameStringList(left: string[], right: string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every((value, index) => value === right[index]);
}

export function extractMarkupTags(message: string): string[] {
  return [...message.matchAll(TAG_PATTERN)].map((match) => match[0]).sort();
}

export function extractHttpUrls(message: string): string[] {
  return [...message.matchAll(URL_PATTERN)]
    .map((match) => match[0].replace(/[.,;:!?)]+$/u, ''))
    .sort();
}

export function describeMarkupMismatch(
  key: string,
  source: string,
  candidate: string
): string | null {
  for (const check of DANGEROUS_PATTERNS) {
    if (check.pattern.test(candidate)) {
      return `${key}: dangerous markup (${check.type})`;
    }
  }

  const sourceTags = extractMarkupTags(source);
  const candidateTags = extractMarkupTags(candidate);
  if (!sameStringList(sourceTags, candidateTags)) {
    return `${key}: expected tags [${sourceTags.join(', ')}], got [${candidateTags.join(', ')}]`;
  }

  if (extractHttpUrls(source).length === 0 && extractHttpUrls(candidate).length > 0) {
    return `${key}: translation adds a URL that English does not have`;
  }

  return null;
}

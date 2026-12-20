const ICU_TYPE_VALUES = ['plural', 'select', 'selectordinal'] as const;
type IcuType = (typeof ICU_TYPE_VALUES)[number];

export type MessageSignature = {
  placeholders: string[];
  icuVariables: string[];
  icuCategories: Record<string, string[]>;
  icuTypes: Record<string, IcuType>;
};

function isIcuType(value: string): value is IcuType {
  return ICU_TYPE_VALUES.some((type) => type === value);
}

function skipWhitespace(source: string, index: number): number {
  let cursor = index;
  while (cursor < source.length && /\s/.test(source[cursor] ?? '')) {
    cursor += 1;
  }
  return cursor;
}

function readIdentifier(source: string, index: number): { value: string; next: number } | null {
  const start = skipWhitespace(source, index);
  const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(start));
  if (match === null) {
    return null;
  }
  return { value: match[0], next: start + match[0].length };
}

function findMatchingBrace(source: string, openIndex: number): number {
  let depth = 0;
  for (let cursor = openIndex; cursor < source.length; cursor += 1) {
    const char = source[cursor];
    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        return cursor;
      }
    }
  }
  return -1;
}

function parseIcuCategories(body: string): string[] {
  const categories: string[] = [];
  let cursor = 0;
  while (cursor < body.length) {
    cursor = skipWhitespace(body, cursor);
    if (cursor >= body.length) {
      break;
    }
    const ident = readIdentifier(body, cursor);
    if (ident === null) {
      cursor += 1;
      continue;
    }
    const afterIdent = skipWhitespace(body, ident.next);
    if (body[afterIdent] !== '{') {
      cursor = ident.next;
      continue;
    }
    const close = findMatchingBrace(body, afterIdent);
    if (close === -1) {
      break;
    }
    categories.push(ident.value);
    cursor = close + 1;
  }
  return categories;
}

function copyNestedSignature(
  nested: MessageSignature,
  placeholders: Set<string>,
  icuVariables: Set<string>,
  icuCategories: Record<string, string[]>,
  icuTypes: Record<string, IcuType>
): void {
  for (const placeholder of nested.placeholders) {
    placeholders.add(placeholder);
  }
  for (const variable of nested.icuVariables) {
    icuVariables.add(variable);
    icuCategories[variable] = nested.icuCategories[variable] ?? [];
    const nestedType = nested.icuTypes[variable];
    if (nestedType !== undefined) {
      icuTypes[variable] = nestedType;
    }
  }
}

export function extractMessageSignature(message: string): MessageSignature {
  const placeholders = new Set<string>();
  const icuVariables = new Set<string>();
  const icuCategories: Record<string, string[]> = {};
  const icuTypes: Record<string, IcuType> = {};

  let cursor = 0;
  while (cursor < message.length) {
    const open = message.indexOf('{', cursor);
    if (open === -1) {
      break;
    }
    const close = findMatchingBrace(message, open);
    if (close === -1) {
      break;
    }

    const inner = message.slice(open + 1, close);
    const ident = readIdentifier(inner, 0);
    if (ident !== null) {
      const afterIdent = skipWhitespace(inner, ident.next);
      if (inner[afterIdent] === ',') {
        const typeIdent = readIdentifier(inner, afterIdent + 1);
        if (typeIdent !== null && isIcuType(typeIdent.value)) {
          icuVariables.add(ident.value);
          icuTypes[ident.value] = typeIdent.value;
          const afterType = skipWhitespace(inner, typeIdent.next);
          const categoryBody = inner[afterType] === ',' ? inner.slice(afterType + 1) : '';
          icuCategories[ident.value] = parseIcuCategories(categoryBody);
          copyNestedSignature(
            extractMessageSignature(categoryBody),
            placeholders,
            icuVariables,
            icuCategories,
            icuTypes
          );
          cursor = close + 1;
          continue;
        }
      } else if (afterIdent === inner.length) {
        placeholders.add(ident.value);
      }
    }

    copyNestedSignature(
      extractMessageSignature(inner),
      placeholders,
      icuVariables,
      icuCategories,
      icuTypes
    );
    cursor = close + 1;
  }

  return {
    placeholders: [...placeholders].sort(),
    icuVariables: [...icuVariables].sort(),
    icuCategories,
    icuTypes,
  };
}

function sameStringList(left: string[], right: string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  return left.every((value, index) => value === right[index]);
}

function sortedCategories(categories: string[] | undefined): string[] {
  return [...(categories ?? [])].sort();
}

function localePluralCategories(locale: string, icuType: IcuType): string[] {
  const ruleType = icuType === 'selectordinal' ? 'ordinal' : 'cardinal';
  return [...new Intl.PluralRules(locale, { type: ruleType }).resolvedOptions().pluralCategories];
}

function allowedPluralCategories(
  locale: string,
  sourceCategories: string[],
  icuType: IcuType
): Set<string> {
  const allowed = new Set(sourceCategories);
  for (const category of localePluralCategories(locale, icuType)) {
    allowed.add(category);
  }
  return allowed;
}

function pluralCategoriesMatch(
  sourceCategories: string[],
  candidateCategories: string[],
  locale: string,
  icuType: IcuType
): boolean {
  if (!candidateCategories.includes('other')) {
    return false;
  }
  const allowed = allowedPluralCategories(locale, sourceCategories, icuType);
  return candidateCategories.every((category) => allowed.has(category));
}

function categoriesMatch(
  source: MessageSignature,
  candidate: MessageSignature,
  variable: string,
  locale: string | undefined
): boolean {
  const sourceCategories = sortedCategories(source.icuCategories[variable]);
  const candidateCategories = sortedCategories(candidate.icuCategories[variable]);
  const sourceType = source.icuTypes[variable];
  const candidateType = candidate.icuTypes[variable];
  if (sourceType !== candidateType) {
    return false;
  }
  if (locale === undefined || sourceType === undefined || sourceType === 'select') {
    return sameStringList(sourceCategories, candidateCategories);
  }
  return pluralCategoriesMatch(sourceCategories, candidateCategories, locale, sourceType);
}

export function signaturesMatch(
  source: MessageSignature,
  candidate: MessageSignature,
  locale?: string
): boolean {
  if (!sameStringList(source.placeholders, candidate.placeholders)) {
    return false;
  }
  if (!sameStringList(source.icuVariables, candidate.icuVariables)) {
    return false;
  }
  for (const variable of source.icuVariables) {
    if (!categoriesMatch(source, candidate, variable, locale)) {
      return false;
    }
  }
  return true;
}

export function describeSignatureMismatch(
  key: string,
  source: MessageSignature,
  candidate: MessageSignature
): string {
  return `${key}: expected placeholders [${source.placeholders.join(', ')}] ICU [${source.icuVariables.join(', ')}], got placeholders [${candidate.placeholders.join(', ')}] ICU [${candidate.icuVariables.join(', ')}]`;
}

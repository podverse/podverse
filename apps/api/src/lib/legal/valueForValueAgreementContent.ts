import { config } from '@api/config/index.js';
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { getDefaultLocale } from '@podverse/orm';

const DRAFT_BANNER = '<!-- Draft pending legal review. Do not treat this text as approved. -->';

const BUNDLED_FROM_MODULE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../legal/value-for-value-agreement'
);

export function resolveValueForValueAgreementContentDir(): string {
  const fromEnv = config.valueForValueAgreement.contentDir.trim();
  if (fromEnv !== '') {
    return fromEnv;
  }
  if (existsSync(path.join(BUNDLED_FROM_MODULE, 'en-US.md'))) {
    return BUNDLED_FROM_MODULE;
  }
  return path.join(process.cwd(), 'apps', 'api', 'legal', 'value-for-value-agreement');
}

function omitLinesWithPlaceholder(markdown: string, placeholder: string): string {
  return markdown
    .split('\n')
    .filter((line) => !line.includes(placeholder))
    .join('\n');
}

function omitExactTrimmedLine(markdown: string, exact: string): string {
  return markdown
    .split('\n')
    .filter((line) => line.trim() !== exact)
    .join('\n');
}

export function interpolateValueForValueAgreementMarkdown(markdown: string): string {
  const contactEmail = config.terms.contactEmail.trim();
  let prepared = omitExactTrimmedLine(markdown, DRAFT_BANNER);
  if (contactEmail === '') {
    prepared = omitLinesWithPlaceholder(prepared, '{contact_email}');
  }

  return prepared
    .replaceAll('{brand_name}', config.brandName)
    .replaceAll('{contact_email}', contactEmail);
}

function resolveDefaultLocale(): string {
  try {
    return getDefaultLocale();
  } catch {
    return 'en-US';
  }
}

export function resolveValueForValueAgreementMarkdownPath(
  requestedLocale: string,
  contentDir = resolveValueForValueAgreementContentDir()
): string {
  const defaultLocale = resolveDefaultLocale();
  const languagePrefix = requestedLocale.split('-')[0] ?? requestedLocale;
  const candidates = [requestedLocale, languagePrefix, defaultLocale, 'en-US'];
  const seen = new Set<string>();

  for (const locale of candidates) {
    if (seen.has(locale)) {
      continue;
    }
    seen.add(locale);
    const filePath = path.join(contentDir, `${locale}.md`);
    if (existsSync(filePath)) {
      return filePath;
    }
  }

  throw new Error('Value for Value agreement file is not available');
}

export function loadValueForValueAgreementMarkdown(requestedLocale: string): string {
  return interpolateValueForValueAgreementMarkdown(
    readFileSync(resolveValueForValueAgreementMarkdownPath(requestedLocale), 'utf8')
  );
}

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { type JsonObject, writeJsonFile } from './catalog-json.js';
import { LAYERS, REQUIRED_LOCALES, SOURCE_LOCALE } from './locales.js';

export type FixtureCatalog = {
  packageRoot: string;
  cleanup: () => void;
};

function writeLayerLocale(
  packageRoot: string,
  layer: string,
  locale: string,
  originals: JsonObject,
  overrides?: JsonObject
): void {
  writeJsonFile(path.join(packageRoot, layer, 'originals', `${locale}.json`), originals);
  if (locale !== SOURCE_LOCALE) {
    writeJsonFile(path.join(packageRoot, layer, 'overrides', `${locale}.json`), overrides ?? {});
  }
}

export function createFixtureCatalog(options?: {
  consumerOverrides?: Record<string, JsonObject>;
  extraConsumerOriginals?: Record<string, JsonObject>;
}): FixtureCatalog {
  const packageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-catalog-'));

  const sharedEn: JsonObject = {
    language: {
      language: 'Language',
      greeting: 'Hello {name}',
    },
  };
  const consumerEn: JsonObject = {
    media_player: {
      auto_queue: 'Auto Queue',
      items: '{count, plural, one {# item} other {# items}}',
    },
  };
  const managementEn: JsonObject = {
    dashboard: { title: 'Dashboard' },
  };
  const mobileEn: JsonObject = {
    permissions: { title: 'Permissions' },
  };

  const originalsByLayer: Record<string, JsonObject> = {
    shared: sharedEn,
    consumer: consumerEn,
    management: managementEn,
    mobile: mobileEn,
  };

  for (const layer of LAYERS) {
    const english = originalsByLayer[layer] ?? {};
    for (const locale of REQUIRED_LOCALES) {
      const originals =
        locale === SOURCE_LOCALE
          ? english
          : options?.extraConsumerOriginals?.[locale] && layer === 'consumer'
            ? options.extraConsumerOriginals[locale]
            : english;
      const overrides = layer === 'consumer' ? options?.consumerOverrides?.[locale] : undefined;
      writeLayerLocale(packageRoot, layer, locale, originals, overrides);
    }
  }

  return {
    packageRoot,
    cleanup: () => {
      fs.rmSync(packageRoot, { recursive: true, force: true });
    },
  };
}

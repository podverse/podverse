import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  deepMerge,
  isJsonObject,
  type JsonObject,
  mergeForCompiled,
  parseJsonObject,
  writeJsonFile,
} from './catalog-json.js';
import { isCliEntry } from './cli.js';
import { type LayerName, LAYERS, REQUIRED_LOCALES, SOURCE_LOCALE } from './locales.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PACKAGE_ROOT = path.resolve(__dirname, '..');
const MONOREPO_ROOT = path.resolve(PACKAGE_ROOT, '../..');

export type CompileCatalogOptions = {
  packageRoot?: string;
  monorepoRoot?: string;
  writeAppOutputs?: boolean;
};

function layerPath(
  packageRoot: string,
  layer: LayerName,
  section: 'originals' | 'overrides' | 'compiled',
  locale: string
): string {
  return path.join(packageRoot, layer, section, `${locale}.json`);
}

function readOverrides(overridesPath: string): JsonObject {
  if (!fs.existsSync(overridesPath)) {
    return {};
  }
  return parseJsonObject(overridesPath);
}

export function compileLayerLocale(
  packageRoot: string,
  layer: LayerName,
  locale: string
): JsonObject {
  const originalsPath = layerPath(packageRoot, layer, 'originals', locale);
  const overridesPath = layerPath(packageRoot, layer, 'overrides', locale);
  const compiledPath = layerPath(packageRoot, layer, 'compiled', locale);

  const originals = parseJsonObject(originalsPath);

  if (locale === SOURCE_LOCALE) {
    writeJsonFile(compiledPath, originals);
    return originals;
  }

  const merged = mergeForCompiled(originals, readOverrides(overridesPath));
  if (!isJsonObject(merged)) {
    throw new Error(`Unexpected non-object compile result for ${layer}/${locale}`);
  }

  writeJsonFile(compiledPath, merged);
  return merged;
}

export function compileLayers(packageRoot: string): Record<LayerName, Record<string, JsonObject>> {
  const compiledByLayer: Record<LayerName, Record<string, JsonObject>> = {
    shared: {},
    consumer: {},
    management: {},
    mobile: {},
  };

  for (const layer of LAYERS) {
    for (const locale of REQUIRED_LOCALES) {
      compiledByLayer[layer][locale] = compileLayerLocale(packageRoot, layer, locale);
    }
  }

  return compiledByLayer;
}

export function writeAppCompiledOutputs(
  compiledByLayer: Record<LayerName, Record<string, JsonObject>>,
  monorepoRoot: string
): void {
  const appTargets: Record<string, { layers: LayerName[]; outputDir: string }> = {
    web: {
      layers: ['shared', 'consumer'],
      outputDir: path.join(monorepoRoot, 'apps/web/i18n/compiled'),
    },
    management: {
      layers: ['shared', 'management'],
      outputDir: path.join(monorepoRoot, 'apps/management-web/i18n/compiled'),
    },
    mobile: {
      layers: ['shared', 'consumer', 'mobile'],
      outputDir: path.join(monorepoRoot, 'apps/mobile/i18n/compiled'),
    },
  };

  for (const target of Object.values(appTargets)) {
    fs.mkdirSync(target.outputDir, { recursive: true });
    for (const locale of REQUIRED_LOCALES) {
      const merged = target.layers.reduce<JsonObject>((acc, layer) => {
        return deepMerge(acc, compiledByLayer[layer][locale] ?? {});
      }, {});

      writeJsonFile(path.join(target.outputDir, `${locale}.json`), merged);
    }
  }
}

export function compileCatalog(options: CompileCatalogOptions = {}): void {
  const packageRoot = options.packageRoot ?? PACKAGE_ROOT;
  const monorepoRoot = options.monorepoRoot ?? MONOREPO_ROOT;
  const compiledByLayer = compileLayers(packageRoot);
  if (options.writeAppOutputs !== false) {
    writeAppCompiledOutputs(compiledByLayer, monorepoRoot);
  }
}

function main(): void {
  compileCatalog();
  console.info('✅ i18n-catalog compile complete');
}

if (isCliEntry(import.meta.url)) {
  main();
}

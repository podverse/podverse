import SwaggerParser from '@apidevtools/swagger-parser';

import type { OpenApiSpecLike } from './toolgen.js';

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null;
}

function resolvePointer(root: unknown, ref: string): unknown {
  if (!ref.startsWith('#/')) return undefined;

  const parts = ref
    .slice(2)
    .split('/')
    .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));

  let current: unknown = root;
  for (const part of parts) {
    if (!isJsonObject(current) || !(part in current)) return undefined;
    current = current[part];
  }

  return current;
}

function repairMissingRefs(root: unknown): number {
  const seen = new WeakSet<object>();
  let repaired = 0;

  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return;
    if (seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      for (const entry of node) visit(entry);
      return;
    }

    if (!isJsonObject(node)) return;

    const object = node;
    const ref = object.$ref;
    if (
      typeof ref === 'string' &&
      ref.startsWith('#/') &&
      resolvePointer(root, ref) === undefined
    ) {
      delete object.$ref;
      object.description =
        typeof object.description === 'string'
          ? object.description
          : `Unresolved OpenAPI reference: ${ref}`;
      repaired++;
    }

    for (const value of Object.values(object)) visit(value);
  };

  visit(root);
  return repaired;
}

const DEFAULT_SPEC_TIMEOUT_MS = 30_000;

function isHttpSource(source: string): boolean {
  return source.startsWith('http://') || source.startsWith('https://');
}

/**
 * An HTTP(S) document is loaded here so SwaggerParser does not download it.
 * The parser refuses loopback names, private addresses, and hostnames that
 * resolve to them. The Podverse API base is one of those hosts.
 */
async function parseHttpSource(source: string, timeoutMs: number) {
  const response = await fetch(source, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`OpenAPI spec request failed with status ${response.status}`);
  }

  const body = await response.text();
  return SwaggerParser.parse(source, {
    resolve: {
      http: {
        canRead: /^https?:\/\//i,
        read() {
          return body;
        },
      },
    },
  });
}

/**
 * Parse and dereference an OpenAPI document from a file path or HTTP(S) URL.
 *
 * An HTTP(S) URL is loaded with global fetch. SwaggerParser parses that body
 * and does not download the URL. A file path is read by SwaggerParser.
 *
 * Some generated PVNG specs contain references to components that have not been
 * emitted yet. SwaggerParser.dereference refuses to run in that case, so repair
 * those dangling local references first and keep the rest of the tool registry
 * usable.
 */
export async function loadOpenApiSpec(
  source: string,
  timeoutMs: number = DEFAULT_SPEC_TIMEOUT_MS
): Promise<OpenApiSpecLike> {
  const parsed = isHttpSource(source)
    ? await parseHttpSource(source, timeoutMs)
    : await SwaggerParser.parse(source);
  const repaired = repairMissingRefs(parsed);

  if (repaired > 0) {
    console.error(`Repaired ${repaired} unresolved OpenAPI $ref(s) in ${source}.`);
  }

  return SwaggerParser.dereference(parsed);
}

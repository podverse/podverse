import SwaggerParser from '@apidevtools/swagger-parser';

import type { OpenApiSpecLike } from './toolgen.js';

type JsonObject = Record<string, unknown>;

function resolvePointer(root: unknown, ref: string): unknown {
  if (!ref.startsWith('#/')) return undefined;

  const parts = ref
    .slice(2)
    .split('/')
    .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'));

  let current: unknown = root;
  for (const part of parts) {
    if (current === null || typeof current !== 'object') return undefined;
    if (!(part in (current as JsonObject))) return undefined;
    current = (current as JsonObject)[part];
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

    const object = node as JsonObject;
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

/**
 * Parse and dereference an OpenAPI document from a file path or HTTP(S) URL.
 *
 * Some generated PVNG specs contain references to components that have not been
 * emitted yet. SwaggerParser.dereference refuses to run in that case, so repair
 * those dangling local references first and keep the rest of the tool registry
 * usable.
 */
export async function loadOpenApiSpec(source: string): Promise<OpenApiSpecLike> {
  const parsed = await SwaggerParser.parse(source);
  const repaired = repairMissingRefs(parsed);

  if (repaired > 0) {
    console.error(`Repaired ${repaired} unresolved OpenAPI $ref(s) in ${source}.`);
  }

  return SwaggerParser.dereference(parsed);
}

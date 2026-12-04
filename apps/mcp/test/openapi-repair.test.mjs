import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import test from 'node:test';
import { loadOpenApiSpec } from '../dist/openapi.js';

test('repairs dangling local OpenAPI refs instead of failing startup', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'podverse-mcp-spec-'));
  const file = path.join(directory, 'openapi.yml');

  fs.writeFileSync(
    file,
    `openapi: 3.0.3
info:
  title: Test
  version: 1.0.0
paths:
  /x:
    get:
      responses:
        "429":
          description: Too many requests
          content:
            application/json:
              schema:
                $ref: "#/components/schemas/MissingRateLimit"
`
  );

  try {
    const spec = await loadOpenApiSpec(file);
    const schema = spec.paths['/x'].get.responses['429'].content['application/json'].schema;
    assert.equal(schema.$ref, undefined);
    assert.match(schema.description, /Unresolved OpenAPI reference/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

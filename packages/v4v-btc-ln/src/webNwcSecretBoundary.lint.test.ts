import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { ESLint } from 'eslint';
import { ESLint as ESLintClass } from 'eslint';
import { describe, expect, it } from 'vitest';

import {
  NWC_BROWSER_SECRET_CLEANUP_FILE,
  NWC_PACKAGE_EXPORT_NAMES,
  WEBSITE_PAYS_WITH_WEBLN,
} from '../../../eslint-rules/no-web-nwc-secret-literal.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const srcDir = path.dirname(fileURLToPath(import.meta.url));

const eslint = new ESLintClass({
  cwd: repoRoot,
  overrideConfigFile: path.join(repoRoot, 'eslint.config.mjs'),
});

const messageText = (messages: readonly ESLint.LintResult['messages'][number][]): string =>
  messages.map((message) => message.message).join('\n');

const lintWebFile = async (relativePath: string, code: string): Promise<string> => {
  const [result] = await eslint.lintText(code, {
    filePath: path.join(repoRoot, relativePath),
    warnIgnored: true,
  });
  return messageText(result?.messages ?? []);
};

const exportedNames = (source: string): string[] => {
  const names: string[] = [];
  const declarations =
    /^export (?:async )?(?:function|const|class|type|interface|enum) ([A-Za-z0-9_]+)/gm;
  for (const match of source.matchAll(declarations)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  const lists = /^export (?:type )?\{([^}]+)\}/gm;
  for (const match of source.matchAll(lists)) {
    const body = match[1] ?? '';
    for (const part of body.split(',')) {
      const withoutType = part.trim().replace(/^type /, '');
      const pieces = withoutType.split(/\s+as\s+/);
      const exported = (pieces[1] ?? pieces[0] ?? '').trim();
      if (exported !== '') {
        names.push(exported);
      }
    }
  }
  return names;
};

describe('website NWC secret boundary', () => {
  it('lists every NWC name the lightning package index re-exports', () => {
    const index = fs.readFileSync(path.join(srcDir, 'index.ts'), 'utf8');
    const modules = [...index.matchAll(/export \* from '\.\/(nwc[^']+)\.js';/g)].map(
      (match) => match[1]
    );
    const found = modules.flatMap((moduleName) => {
      if (moduleName === undefined) {
        return [];
      }
      const source = fs.readFileSync(path.join(srcDir, `${moduleName}.ts`), 'utf8');
      expect(source.includes('export default')).toBe(false);
      return exportedNames(source);
    });
    expect(found.slice().sort()).toEqual([...NWC_PACKAGE_EXPORT_NAMES].slice().sort());
  });

  it('rejects each NWC import from the package root and from the website entry', async () => {
    const names = NWC_PACKAGE_EXPORT_NAMES.join(', ');
    const rootImport = await lintWebFile(
      'apps/web/src/forbidden-nwc-root.ts',
      `import { ${names} } from '@podverse/v4v-btc-ln';\nexport const values = [${names}];\n`
    );
    const webImport = await lintWebFile(
      'apps/web/src/forbidden-nwc-web.ts',
      `import { ${names} } from '@podverse/v4v-btc-ln/web';\nexport const values = [${names}];\n`
    );
    const typeImport = await lintWebFile(
      'apps/web/src/forbidden-nwc-type.ts',
      `import type { NwcController } from '@podverse/v4v-btc-ln';\nexport type Controller = NwcController;\n`
    );
    const namespaceImport = await lintWebFile(
      'apps/web/e2e/forbidden-nwc-namespace.ts',
      `import * as lightning from '@podverse/v4v-btc-ln';\nexport const value = lightning;\n`
    );
    for (const name of NWC_PACKAGE_EXPORT_NAMES) {
      expect(rootImport).toContain(`'${name}'`);
      expect(webImport).toContain(`'${name}'`);
    }
    expect(rootImport).toContain(WEBSITE_PAYS_WITH_WEBLN);
    expect(webImport).toContain(WEBSITE_PAYS_WITH_WEBLN);
    expect(typeImport).toContain(WEBSITE_PAYS_WITH_WEBLN);
    expect(namespaceImport).toContain(WEBSITE_PAYS_WITH_WEBLN);
  });

  it('rejects wallet packages on every path', async () => {
    const samples = [
      `import sdk from '@getalby/sdk';\nexport const value = sdk;\n`,
      `import { NWCClient } from '@getalby/sdk/nwc';\nexport const value = NWCClient;\n`,
      `import tools from 'nostr-tools';\nexport const value = tools;\n`,
      `import { SimplePool } from 'nostr-tools/pool';\nexport const value = SimplePool;\n`,
    ];
    for (const [index, code] of samples.entries()) {
      const text = await lintWebFile(`apps/web/src/forbidden-wallet-${index}.ts`, code);
      expect(text).toContain(WEBSITE_PAYS_WITH_WEBLN);
    }
  });

  it('rejects wallet secret strings, including a template', async () => {
    const code = [
      "const connection = 'podverse.nwc.connection';",
      "const connect = 'nostr+walletconnect://example';",
      'const auth = `nostr+walletauth://example`;',
      'export const keys = [connection, connect, auth];',
      '',
    ].join('\n');
    const text = await lintWebFile('apps/web/sidecar/forbidden-secret.ts', code);
    expect(text.split(WEBSITE_PAYS_WITH_WEBLN).length - 1).toBe(3);
  });

  it('allows the stored-key cleanup file to name those strings', async () => {
    const code = [
      "const connection = 'podverse.nwc.connection';",
      "const connect = 'nostr+walletconnect://example';",
      "const auth = 'nostr+walletauth://example';",
      'export const keys = [connection, connect, auth];',
      '',
    ].join('\n');
    const virtual = await lintWebFile(NWC_BROWSER_SECRET_CLEANUP_FILE, code);
    expect(virtual).not.toContain('ignored');
    expect(virtual).not.toContain(WEBSITE_PAYS_WITH_WEBLN);

    const [result] = await eslint.lintFiles([NWC_BROWSER_SECRET_CLEANUP_FILE]);
    const real = messageText(result?.messages ?? []);
    expect(real).not.toContain('ignored');
    expect(real).not.toContain(WEBSITE_PAYS_WITH_WEBLN);
  });

  it('allows the website Lightning entry', async () => {
    const text = await lintWebFile(
      'apps/web/src/allowed-webln.ts',
      `import { isLnaddressRecipient } from '@podverse/v4v-btc-ln/web';\nexport const check = isLnaddressRecipient;\n`
    );
    expect(text).not.toContain(WEBSITE_PAYS_WITH_WEBLN);
    expect(text).toBe('');
  });
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(scriptDir, '..', '..');

const FIXTURE_FILES = [
  ['infra/config/env-templates/db.env.example', 'infra/config/local/db.env'],
  ['infra/config/env-templates/mq.env.example', 'infra/config/local/mq.env'],
  ['infra/config/env-templates/keyvaldb.env.example', 'infra/config/local/keyvaldb.env'],
  [
    'infra/config/env-templates/directory-filter.env.example',
    'infra/config/local/directory-filter.env',
  ],
  ['apps/api/.env.example', 'infra/config/local/api.env'],
  ['apps/workers/.env.example', 'infra/config/local/workers.env'],
  ['apps/management-api/.env.example', 'infra/config/local/management-api.env'],
  ['infra/config/env-templates/web.env.example', 'infra/config/local/web.env'],
  ['apps/web/sidecar/.env.example', 'infra/config/local/web-sidecar.env'],
  [
    'infra/config/env-templates/management-web.env.example',
    'infra/config/local/management-web.env',
  ],
  [
    'apps/management-web/sidecar/.env.example',
    'infra/config/local/management-web-sidecar.env',
  ],
  ['apps/api/.env.example', 'apps/api/.env'],
  ['apps/mcp/.env.example', 'apps/mcp/.env'],
  ['apps/workers/.env.example', 'apps/workers/.env'],
  ['apps/management-api/.env.example', 'apps/management-api/.env'],
  ['apps/mobile/.env.example', 'apps/mobile/.env'],
  ['apps/web/.env.example', 'apps/web/.env.local'],
  ['apps/web/sidecar/.env.example', 'apps/web/sidecar/.env'],
  ['apps/management-web/.env.example', 'apps/management-web/.env.local'],
  ['apps/management-web/sidecar/.env.example', 'apps/management-web/sidecar/.env'],
  [
    'dev/env-overrides/local/local-secrets.env.example',
    'dev/env-overrides/local/local-secrets.env.example',
  ],
];

const BILLING_ENV_FILES = [
  'apps/api/.env',
  'apps/workers/.env',
  'apps/management-api/.env',
  'infra/config/local/api.env',
  'infra/config/local/workers.env',
  'infra/config/local/management-api.env',
];

function createFixture() {
  const root = mkdtempSync(join(tmpdir(), 'podverse-setup-billing-'));
  cpSync(scriptDir, join(root, 'scripts/local-env'), { recursive: true });
  mkdirSync(join(root, 'home'), { recursive: true });

  for (const [source, destination] of FIXTURE_FILES) {
    const target = join(root, destination);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(repoRoot, source), target);
  }

  return root;
}

function writeOverrides(root, { googlePlayPath, applePrivateKeyPath }) {
  const overridesDir = join(root, 'dev/env-overrides/local');
  mkdirSync(overridesDir, { recursive: true });
  writeFileSync(
    join(overridesDir, 'billing-google-play.env'),
    [
      'BILLING_GOOGLE_PLAY_ENABLED="true"',
      'GOOGLE_PLAY_PACKAGE_NAME="com.podverse.app.test"',
      `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH="${googlePlayPath}"`,
      'GOOGLE_PLAY_RTDN_PUSH_AUDIENCE="podverse-local-rtdn"',
      'GOOGLE_PLAY_RTDN_PUSH_SERVICE_ACCOUNT_EMAIL="rtdn@example.test"',
      '',
    ].join('\n')
  );
  writeFileSync(
    join(overridesDir, 'billing-apple.env'),
    [
      'BILLING_APPLE_IAP_ENABLED="true"',
      'APPLE_IAP_ISSUER_ID="issuer-test"',
      'APPLE_IAP_KEY_ID="key-test"',
      `APPLE_IAP_PRIVATE_KEY_PATH="${applePrivateKeyPath}"`,
      'APPLE_IAP_BUNDLE_ID="com.podverse.app.test"',
      'APPLE_IAP_ENVIRONMENT="sandbox"',
      '',
    ].join('\n')
  );
}

function writeSecret(root, relativePath, contents) {
  const target = join(root, relativePath);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, contents);
  return target;
}

function runSetup(root, env = {}) {
  const result = spawnSync('bash', [join(root, 'scripts/local-env/setup.sh')], {
    cwd: root,
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      HOME: join(root, 'home'),
      CI: '1',
      ...env,
    },
  });
  assert.equal(
    result.status,
    0,
    `setup.sh failed (${result.status}):\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`
  );
  return result;
}

function readEnvVar(root, relativePath, name) {
  const contents = readFileSync(join(root, relativePath), 'utf8');
  const line = contents.split('\n').find((entry) => entry.startsWith(`${name}=`));
  if (line === undefined) {
    return undefined;
  }
  const raw = line.slice(name.length + 1);
  return raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1) : raw;
}

function assertAllTargetFiles(root, expected) {
  for (const file of BILLING_ENV_FILES) {
    for (const [name, value] of Object.entries(expected)) {
      assert.equal(readEnvVar(root, file, name), value, `${name} in ${file}`);
    }
  }
}

test('host mode keeps file-backed billing adapters enabled when secret paths are unavailable', () => {
  const root = createFixture();
  try {
    const googlePlayPath = join(root, 'missing-host-google-play.json');
    const applePrivateKeyPath = join(root, 'missing-host-apple.p8');
    writeOverrides(root, { googlePlayPath, applePrivateKeyPath });

    const result = runSetup(root);

    assert.doesNotMatch(result.stderr, /is not readable inside org-sandbox/);
    assertAllTargetFiles(root, {
      BILLING_GOOGLE_PLAY_ENABLED: 'true',
      GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH: googlePlayPath,
      BILLING_APPLE_IAP_ENABLED: 'true',
      APPLE_IAP_PRIVATE_KEY_PATH: applePrivateKeyPath,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('sandbox mode disables unreadable file-backed billing adapters and warns', () => {
  const root = createFixture();
  try {
    const googlePlayPath = join(root, 'missing-host-google-play.json');
    const applePrivateKeyPath = join(root, 'missing-host-apple.p8');
    writeOverrides(root, { googlePlayPath, applePrivateKeyPath });

    const result = runSetup(root, { ORG_SANDBOX_CONTAINER: '1' });

    assert.match(
      result.stderr,
      /Google Play credential file is not readable inside org-sandbox \(GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH=/
    );
    assert.match(result.stderr, /disabling BILLING_GOOGLE_PLAY_ENABLED/);
    assert.match(
      result.stderr,
      /Apple IAP credential file is not readable inside org-sandbox \(APPLE_IAP_PRIVATE_KEY_PATH=/
    );
    assert.match(result.stderr, /disabling BILLING_APPLE_IAP_ENABLED/);
    assertAllTargetFiles(root, {
      BILLING_GOOGLE_PLAY_ENABLED: '',
      GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH: '',
      BILLING_APPLE_IAP_ENABLED: '',
      APPLE_IAP_PRIVATE_KEY_PATH: '',
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('sandbox mode keeps readable file-backed billing adapters enabled', () => {
  const root = createFixture();
  try {
    const googlePlayPath = writeSecret(root, 'mounted-secrets/google-play.json', '{}');
    const applePrivateKeyPath = writeSecret(root, 'mounted-secrets/apple.p8', 'test-key');
    writeOverrides(root, { googlePlayPath, applePrivateKeyPath });

    const result = runSetup(root, { ORG_SANDBOX_CONTAINER: '1' });

    assert.doesNotMatch(result.stderr, /is not readable inside org-sandbox/);
    assertAllTargetFiles(root, {
      BILLING_GOOGLE_PLAY_ENABLED: 'true',
      GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH: googlePlayPath,
      BILLING_APPLE_IAP_ENABLED: 'true',
      APPLE_IAP_PRIVATE_KEY_PATH: applePrivateKeyPath,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('sandbox mode disables only the adapter whose credential file is unreadable', () => {
  const root = createFixture();
  try {
    const googlePlayPath = writeSecret(root, 'mounted-secrets/google-play.json', '{}');
    const applePrivateKeyPath = join(root, 'missing-host-apple.p8');
    writeOverrides(root, { googlePlayPath, applePrivateKeyPath });

    const result = runSetup(root, { ORG_SANDBOX_CONTAINER: '1' });

    assert.doesNotMatch(result.stderr, /Google Play credential file is not readable/);
    assert.match(result.stderr, /Apple IAP credential file is not readable/);
    assertAllTargetFiles(root, {
      BILLING_GOOGLE_PLAY_ENABLED: 'true',
      GOOGLE_PLAY_SERVICE_ACCOUNT_JSON_PATH: googlePlayPath,
      BILLING_APPLE_IAP_ENABLED: '',
      APPLE_IAP_PRIVATE_KEY_PATH: '',
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

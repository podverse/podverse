import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const localDbInitPath = fileURLToPath(new URL('./local-db-init.sh', import.meta.url));
const verifyWrapperPath = fileURLToPath(
  new URL('./verify-bootstrap-contract.sh', import.meta.url)
);
const canonicalVerifyPath = fileURLToPath(
  new URL(
    '../../infra/k8s/base/ops/source/database/runner/verify-bootstrap-contract.sh',
    import.meta.url
  )
);
const canonicalVerifyContents = readFileSync(canonicalVerifyPath, 'utf8');

const DB_ENV_FIXTURE = `DB_APP_NAME="podverse_app"
DB_APP_OWNER_USER="podverse_app_owner"
DB_APP_OWNER_PASSWORD="app-owner-secret"
DB_APP_MIGRATOR_USER="podverse_app_migrator"
DB_APP_MIGRATOR_PASSWORD="app-migrator-secret"
DB_APP_READ_WRITE_USER="podverse_app_read_write"
DB_APP_READ_WRITE_PASSWORD="app-read-write-secret"
DB_APP_READ_USER="podverse_app_read"
DB_APP_READ_PASSWORD="app-read-secret"
DB_MANAGEMENT_NAME="podverse_management"
DB_MANAGEMENT_OWNER_USER="podverse_management_owner"
DB_MANAGEMENT_OWNER_PASSWORD="mgmt-owner-secret"
DB_MANAGEMENT_MIGRATOR_USER="podverse_management_migrator"
DB_MANAGEMENT_MIGRATOR_PASSWORD="mgmt-migrator-secret"
DB_MANAGEMENT_READ_WRITE_USER="podverse_management_read_write"
DB_MANAGEMENT_READ_WRITE_PASSWORD="mgmt-read-write-secret"
DB_MANAGEMENT_READ_USER="podverse_management_read"
DB_MANAGEMENT_READ_PASSWORD="mgmt-read-secret"
`;

const HOST_DOCKER_STUB = `#!/usr/bin/env bash
set -u
args=("$@")
{
  printf 'DOCKER_CALL\\n'
  for arg in "\${args[@]}"; do
    printf 'ARG:%s\\n' "$arg"
  done
} >> "\${DOCKER_LOG:?}"
if [[ "\${args[0]:-}" == "inspect" ]]; then
  printf 'true\\n'
  exit 0
fi
if [[ "\${args[0]:-}" == "exec" ]]; then
  container_idx=-1
  for i in "\${!args[@]}"; do
    if [[ "\${args[$i]}" == "podverse_local_db" ]]; then
      container_idx=$((i + 1))
      break
    fi
  done
  command="\${args[$container_idx]:-}"
  if [[ "$command" == "bash" ]]; then
    cat > "\${CONTRACT_STDIN_LOG:?}"
    exit 0
  fi
  if [[ "$command" == "psql" ]]; then
    case " $* " in
      *"SELECT 1 FROM pg_database"*) printf '1\\n' ;;
    esac
    exit 0
  fi
fi
exit 0
`;

const FAILING_HOST_PSQL_STUB = `#!/usr/bin/env bash
printf 'HOST_PSQL_CALLED %s\\n' "$*" >> "\${PSQL_LOG:?}"
exit 99
`;

const SANDBOX_PSQL_STUB = `#!/usr/bin/env bash
set -u
args=("$@")
{
  printf 'PSQL_CALL\\n'
  printf 'ENV_DB_HOST=%s\\n' "\${DB_HOST:-}"
  printf 'ENV_DB_PORT=%s\\n' "\${DB_PORT:-}"
  printf 'PGPASSWORD=%s\\n' "\${PGPASSWORD:-}"
  for arg in "\${args[@]}"; do
    printf 'ARG:%s\\n' "$arg"
  done
} >> "\${PSQL_LOG:?}"
query=""
for i in "\${!args[@]}"; do
  case "\${args[$i]}" in
    -c|-tAc)
      next=$((i + 1))
      if [[ $next -lt \${#args[@]} ]]; then
        query="\${args[$next]}"
      fi
      ;;
  esac
done
if [[ -n "$query" ]]; then
  case "$query" in
    *"SELECT 1 FROM pg_database"*) printf '1\\n' ;;
    *"count("* ) printf '1\\n' ;;
    *"pg_extension"*|*"to_regclass"*|*"has_schema_privilege"*|*"has_table_privilege"*|*"SELECT EXISTS"*) printf 't\\n' ;;
  esac
fi
exit 0
`;

const FAILING_DOCKER_STUB = `#!/usr/bin/env bash
printf 'DOCKER_CALLED %s\\n' "$*" >> "\${DOCKER_LOG:?}"
exit 99
`;

function writeScript(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content.endsWith('\n') ? content : `${content}\n`);
  chmodSync(filePath, 0o755);
}

function writeFixtureFile(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, content);
}

function setupFixture() {
  const root = mkdtempSync(join(tmpdir(), 'podverse-local-db-init-'));
  const binDir = join(root, 'bin');
  mkdirSync(binDir, { recursive: true });

  writeScript(
    join(root, 'scripts/database/local-db-init.sh'),
    readFileSync(localDbInitPath, 'utf8')
  );
  writeScript(
    join(root, 'scripts/database/verify-bootstrap-contract.sh'),
    readFileSync(verifyWrapperPath, 'utf8')
  );
  writeScript(
    join(root, 'infra/k8s/base/ops/source/database/runner/verify-bootstrap-contract.sh'),
    canonicalVerifyContents
  );
  writeFixtureFile(join(root, 'infra/config/local/db.env'), DB_ENV_FIXTURE);
  writeFixtureFile(
    join(root, 'infra/development/seeds/local-dev-accounts.sql'),
    '-- test seed fixture\n'
  );
  writeScript(
    join(root, 'scripts/local-env/resolve-slot-env.sh'),
    `#!/usr/bin/env bash
cat <<'EOF'
export DB_APP_NAME='podverse_app_s1'
export DB_MANAGEMENT_NAME='podverse_management_s1'
export DB_PORT='15432'
EOF
`
  );
  writeScript(
    join(root, 'scripts/database/run-linear-migrations.sh'),
    `#!/usr/bin/env bash
{
  printf 'MIGRATION args=%s\\n' "$*"
  printf 'MIGRATION DB_APP_NAME=%s\\n' "\${DB_APP_NAME:-}"
  printf 'MIGRATION DB_MANAGEMENT_NAME=%s\\n' "\${DB_MANAGEMENT_NAME:-}"
} >> "\${STUB_LOG:?}"
`
  );
  writeScript(
    join(root, 'scripts/database/run-postgres-bootstrap-in-container.sh'),
    `#!/usr/bin/env bash
{
  printf 'HOST_BOOTSTRAP args=%s\\n' "$*"
  printf 'HOST_BOOTSTRAP DB_APP_NAME=%s\\n' "\${DB_APP_NAME:-}"
  printf 'HOST_BOOTSTRAP DB_MANAGEMENT_NAME=%s\\n' "\${DB_MANAGEMENT_NAME:-}"
} >> "\${STUB_LOG:?}"
`
  );
  for (const scriptName of [
    '0001_create_app_db_users.sh',
    '0002_create_management_db_users.sh',
  ]) {
    writeScript(
      join(root, 'infra/k8s/base/db/source/bootstrap', scriptName),
      `#!/usr/bin/env bash
{
  printf 'SANDBOX_BOOTSTRAP %s\\n' "$(basename "$0")"
  printf 'SANDBOX_BOOTSTRAP DB_APP_NAME=%s\\n' "\${DB_APP_NAME:-}"
  printf 'SANDBOX_BOOTSTRAP DB_MANAGEMENT_NAME=%s\\n' "\${DB_MANAGEMENT_NAME:-}"
  printf 'SANDBOX_BOOTSTRAP DB_APP_OWNER_USER=%s\\n' "\${DB_APP_OWNER_USER:-}"
} >> "\${STUB_LOG:?}"
`
    );
  }

  return {
    root,
    binDir,
    stubLog: join(root, 'stub.log'),
    dockerLog: join(root, 'docker.log'),
    psqlLog: join(root, 'psql.log'),
    contractStdinLog: join(root, 'contract.stdin'),
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

function baseEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^(DB_|ORG_SANDBOX_CONTAINER$|WORKTREE_)/.test(key)) {
      delete env[key];
    }
  }
  return env;
}

function parseLogBlocks(text, marker) {
  const calls = [];
  let current = null;
  for (const line of text.split('\n')) {
    if (line === marker) {
      current = { args: [], env: {} };
      calls.push(current);
      continue;
    }
    if (!current) {
      continue;
    }
    if (line.startsWith('ARG:')) {
      current.args.push(line.slice(4));
    } else if (line.startsWith('ENV_DB_HOST=')) {
      current.env.DB_HOST = line.slice('ENV_DB_HOST='.length);
    } else if (line.startsWith('ENV_DB_PORT=')) {
      current.env.DB_PORT = line.slice('ENV_DB_PORT='.length);
    } else if (line.startsWith('PGPASSWORD=')) {
      current.password = line.slice('PGPASSWORD='.length);
    } else if (line.startsWith('DOCKER_CALLED')) {
      current.args.push(line);
    }
  }
  return calls;
}

function parseDockerEnv(args) {
  const env = {};
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] !== '-e' || i + 1 >= args.length) {
      continue;
    }
    i += 1;
    const assignment = args[i];
    const equalsIndex = assignment.indexOf('=');
    assert.ok(equalsIndex > 0, `Expected KEY=VALUE docker env arg, got ${assignment}`);
    env[assignment.slice(0, equalsIndex)] = assignment.slice(equalsIndex + 1);
  }
  return env;
}

function argValue(args, flag) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

function findStubLogIndex(log, predicate, description) {
  const index = log.split('\n').findIndex(predicate);
  assert.ok(index >= 0, `Expected ${description} in stub log:\n${log}`);
  return index;
}

function assertBootstrapPrecedesMigrations(log, appBootstrapPredicate, managementBootstrapPredicate) {
  const appBootstrapIndex = findStubLogIndex(log, appBootstrapPredicate, 'app bootstrap step 1');
  const appMigrationIndex = findStubLogIndex(
    log,
    (line) => line === 'MIGRATION args=--database app',
    'app linear migrations'
  );
  assert.ok(
    appBootstrapIndex < appMigrationIndex,
    `Expected app bootstrap step 1 before app migrations:\n${log}`
  );

  const managementBootstrapIndex = findStubLogIndex(
    log,
    managementBootstrapPredicate,
    'management bootstrap step 2'
  );
  const managementMigrationIndex = findStubLogIndex(
    log,
    (line) => line === 'MIGRATION args=--database management',
    'management linear migrations'
  );
  assert.ok(
    managementBootstrapIndex < managementMigrationIndex,
    `Expected management bootstrap step 2 before management migrations:\n${log}`
  );
}

test('host local_db_init verifies the contract inside podverse_local_db without host psql', () => {
  const ctx = setupFixture();
  try {
    writeScript(join(ctx.binDir, 'docker'), HOST_DOCKER_STUB);
    writeScript(join(ctx.binDir, 'psql'), FAILING_HOST_PSQL_STUB);

    const result = spawnSync(
      'bash',
      [join(ctx.root, 'scripts/database/local-db-init.sh'), 'init'],
      {
        cwd: ctx.root,
        encoding: 'utf8',
        env: {
          ...baseEnv(),
          PATH: `${ctx.binDir}:${process.env.PATH}`,
          ORG_SANDBOX_CONTAINER: '0',
          STUB_LOG: ctx.stubLog,
          DOCKER_LOG: ctx.dockerLog,
          PSQL_LOG: ctx.psqlLog,
          CONTRACT_STDIN_LOG: ctx.contractStdinLog,
        },
      }
    );
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);

    assert.equal(
      existsSync(ctx.psqlLog),
      false,
      existsSync(ctx.psqlLog) ? readFileSync(ctx.psqlLog, 'utf8') : ''
    );

    const calls = parseLogBlocks(readFileSync(ctx.dockerLog, 'utf8'), 'DOCKER_CALL');
    const contractCall = calls.find(
      (call) => call.args.includes('bash') && call.args.includes('-s')
    );
    assert.ok(contractCall, 'Expected docker exec contract verification call');

    const containerIndex = contractCall.args.indexOf('podverse_local_db');
    assert.ok(containerIndex > 0);
    assert.equal(contractCall.args[0], 'exec');
    assert.ok(contractCall.args.slice(0, containerIndex).includes('-i'));
    assert.deepEqual(contractCall.args.slice(containerIndex + 1), ['bash', '-s']);

    assert.deepEqual(parseDockerEnv(contractCall.args.slice(0, containerIndex)), {
      DB_HOST: 'localhost',
      DB_PORT: '5432',
      DB_APP_NAME: 'podverse_app_s1',
      DB_APP_OWNER_USER: 'podverse_app_owner',
      DB_APP_OWNER_PASSWORD: 'app-owner-secret',
      DB_APP_READ_WRITE_USER: 'podverse_app_read_write',
      DB_APP_READ_WRITE_PASSWORD: 'app-read-write-secret',
      DB_APP_READ_USER: 'podverse_app_read',
      DB_APP_READ_PASSWORD: 'app-read-secret',
      DB_MANAGEMENT_NAME: 'podverse_management_s1',
      DB_MANAGEMENT_OWNER_USER: 'podverse_management_owner',
      DB_MANAGEMENT_OWNER_PASSWORD: 'mgmt-owner-secret',
      DB_MANAGEMENT_READ_WRITE_USER: 'podverse_management_read_write',
      DB_MANAGEMENT_READ_WRITE_PASSWORD: 'mgmt-read-write-secret',
      DB_MANAGEMENT_READ_USER: 'podverse_management_read',
      DB_MANAGEMENT_READ_PASSWORD: 'mgmt-read-secret',
    });

    assert.equal(readFileSync(ctx.contractStdinLog, 'utf8'), canonicalVerifyContents);

    const stubLog = readFileSync(ctx.stubLog, 'utf8');
    assertBootstrapPrecedesMigrations(
      stubLog,
      (line) => line.startsWith('HOST_BOOTSTRAP args=') && line.endsWith(' 1'),
      (line) => line.startsWith('HOST_BOOTSTRAP args=') && line.endsWith(' 2')
    );
  } finally {
    ctx.cleanup();
  }
});

test('sandbox local_db_init verifies contract over TCP with slot DBs and role creds', () => {
  const ctx = setupFixture();
  try {
    writeScript(join(ctx.binDir, 'psql'), SANDBOX_PSQL_STUB);
    writeScript(join(ctx.binDir, 'pg_isready'), '#!/usr/bin/env bash\nexit 0');
    writeScript(join(ctx.binDir, 'docker'), FAILING_DOCKER_STUB);

    const result = spawnSync(
      'bash',
      [join(ctx.root, 'scripts/database/local-db-init.sh'), 'init'],
      {
        cwd: ctx.root,
        encoding: 'utf8',
        env: {
          ...baseEnv(),
          PATH: `${ctx.binDir}:${process.env.PATH}`,
          ORG_SANDBOX_CONTAINER: '1',
          DB_HOST: 'podverse_local_db',
          DB_PORT: '5432',
          DB_APP_NAME: 'podverse_app_s1',
          DB_MANAGEMENT_NAME: 'podverse_management_s1',
          STUB_LOG: ctx.stubLog,
          DOCKER_LOG: ctx.dockerLog,
          PSQL_LOG: ctx.psqlLog,
        },
      }
    );
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.equal(
      existsSync(ctx.dockerLog),
      false,
      existsSync(ctx.dockerLog) ? readFileSync(ctx.dockerLog, 'utf8') : ''
    );

    const calls = parseLogBlocks(readFileSync(ctx.psqlLog, 'utf8'), 'PSQL_CALL');
    const roleExpectations = [
      {
        user: 'podverse_app_owner',
        password: 'app-owner-secret',
        db: 'podverse_app_s1',
      },
      {
        user: 'podverse_app_read_write',
        password: 'app-read-write-secret',
        db: 'podverse_app_s1',
      },
      { user: 'podverse_app_read', password: 'app-read-secret', db: 'podverse_app_s1' },
      {
        user: 'podverse_management_owner',
        password: 'mgmt-owner-secret',
        db: 'podverse_management_s1',
      },
      {
        user: 'podverse_management_read_write',
        password: 'mgmt-read-write-secret',
        db: 'podverse_management_s1',
      },
      {
        user: 'podverse_management_read',
        password: 'mgmt-read-secret',
        db: 'podverse_management_s1',
      },
    ];

    for (const expected of roleExpectations) {
      const matchingCalls = calls.filter(
        (call) =>
          argValue(call.args, '-U') === expected.user && argValue(call.args, '-d') === expected.db
      );
      assert.ok(matchingCalls.length > 0, `Expected psql calls for ${expected.user}`);
      for (const call of matchingCalls) {
        assert.equal(call.password, expected.password, expected.user);
        assert.equal(call.env.DB_HOST, 'podverse_local_db', expected.user);
        assert.equal(call.env.DB_PORT, '5432', expected.user);
      }
    }

    assert.equal(
      calls.some((call) =>
        ['podverse_app', 'podverse_management'].includes(argValue(call.args, '-d'))
      ),
      false,
      'Expected slot-scoped database names for every DB call'
    );

    const findContractCall = (queryText, user) =>
      calls.find(
        (call) =>
          (argValue(call.args, '-tAc') || '').includes(queryText) &&
          argValue(call.args, '-U') === user
      );

    assert.ok(findContractCall('has_schema_privilege', 'podverse_app_owner'));
    assert.ok(
      findContractCall('count(*) FROM linear_migration_history', 'podverse_app_read_write')
    );
    assert.ok(findContractCall('count(*) FROM linear_migration_history', 'podverse_app_read'));
    assert.ok(
      findContractCall('admin_account_role', 'podverse_management_read_write'),
      'Expected management admin role check to run as read_write'
    );

    const stubLog = readFileSync(ctx.stubLog, 'utf8');
    assertBootstrapPrecedesMigrations(
      stubLog,
      (line) => line === 'SANDBOX_BOOTSTRAP 0001_create_app_db_users.sh',
      (line) => line === 'SANDBOX_BOOTSTRAP 0002_create_management_db_users.sh'
    );
  } finally {
    ctx.cleanup();
  }
});

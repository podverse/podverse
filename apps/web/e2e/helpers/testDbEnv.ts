export type AppTestDbConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
};

/** Shared slot-scoped test Postgres connection for direct E2E database setup/cleanup. */
export function getAppTestDbConfig(): AppTestDbConfig {
  return {
    host: process.env.TEST_DB_HOST ?? process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.TEST_DB_PORT ?? process.env.DB_PORT ?? '5432'),
    user: process.env.SEED_DB_USER ?? 'podverse_app_read_write',
    password: process.env.SEED_DB_PASSWORD ?? process.env.TEST_DB_APP_READ_WRITE_PASSWORD ?? 'test',
    database: process.env.TEST_DB_NAME ?? process.env.DB_APP_NAME ?? 'podverse_app_test',
  };
}

export type TestValkeyConfig = {
  container: string;
  password: string;
  db: string;
};

/** Shared slot-scoped Valkey container and logical DB used by the E2E API. */
export function getTestValkeyConfig(): TestValkeyConfig {
  return {
    container: process.env.TEST_VALKEY_CONTAINER ?? 'podverse_local_keyvaldb',
    password: process.env.TEST_KEYVALDB_PASSWORD ?? process.env.KEYVALDB_PASSWORD ?? 'test',
    db: process.env.TEST_KEYVALDB_DB ?? process.env.KEYVALDB_DB ?? '1',
  };
}

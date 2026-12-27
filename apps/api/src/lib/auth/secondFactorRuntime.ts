import { config } from '@api/config/index.js';
import { Redis } from 'ioredis';

import type { SecondFactorDeps, SecondFactorKeyValue } from '@podverse/helpers-backend';
import {
  createSecondFactorChallengeRepository,
  createSecondFactorEmailRateLimiter,
  SECOND_FACTOR_MAX_ATTEMPTS,
} from '@podverse/helpers-backend';
import { createAccountSecondFactorRepository } from '@podverse/orm';

const CONNECTION_NAME = 'podverse-api-second-factor';

let connection: Redis | null = null;
let opening: Promise<void> | null = null;

function redis(): Redis {
  if (connection === null) {
    const client = new Redis({
      host: config.keyvaldb.host,
      port: config.keyvaldb.port,
      password: config.keyvaldb.password,
      db: config.keyvaldb.db ?? 0,
      connectionName: CONNECTION_NAME,
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
    });
    // ioredis emits `error` for the same failure the command promise rejects.
    client.on('error', () => undefined);
    connection = client;
  }
  return connection;
}

async function readyClient(): Promise<Redis> {
  const client = redis();
  if (client.status !== 'ready') {
    if (client.status === 'wait') {
      opening ??= client.connect().then(
        () => undefined,
        (error: unknown) => {
          opening = null;
          throw error;
        }
      );
      await opening;
      opening = null;
    }
  }
  if (client.status !== 'ready') {
    throw new Error('Second factor store is unavailable');
  }
  return client;
}

function keyValue(): SecondFactorKeyValue {
  return {
    async get(key) {
      return (await readyClient()).get(key);
    },
    async set(key, value, ttlSeconds) {
      await (await readyClient()).set(key, value, 'EX', ttlSeconds);
    },
    async replace(key, value) {
      await (await readyClient()).set(key, value, 'KEEPTTL');
    },
    async del(key) {
      await (await readyClient()).del(key);
    },
    async increment(key, ttlSeconds) {
      const client = await readyClient();
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, ttlSeconds);
      }
      return count;
    },
    async ttlSeconds(key) {
      const ttl = await (await readyClient()).ttl(key);
      return ttl > 0 ? ttl : 0;
    },
  };
}

export function mainSecondFactorDeps(): SecondFactorDeps {
  const store = keyValue();
  return {
    mode: () => config.secondFactor.mode(),
    keyHex: () => config.secondFactor.keyHex(),
    issuer: () => config.brandName,
    repository: createAccountSecondFactorRepository(),
    challenges: createSecondFactorChallengeRepository(store, 'acct'),
    emailRateLimit: createSecondFactorEmailRateLimiter(
      store,
      {
        perAccountHour: config.secondFactor.emailPerAccountHour(),
        perAccountDay: config.secondFactor.emailPerAccountDay(),
        perIpHour: config.secondFactor.emailPerIpHour(),
      },
      'acct'
    ),
  };
}

const SETTINGS_ATTEMPT_TTL_SECONDS = 10 * 60;

export async function settingsCodeAttempts(accountId: number): Promise<number> {
  const raw = await keyValue().get(`sf:acct:settings:${String(accountId)}`);
  const count = Number(raw ?? '0');
  return Number.isInteger(count) && count > 0 ? count : 0;
}

/** True once this account has missed five settings codes inside the window. */
export async function noteSettingsCodeFailure(accountId: number): Promise<boolean> {
  const count = await keyValue().increment(
    `sf:acct:settings:${String(accountId)}`,
    SETTINGS_ATTEMPT_TTL_SECONDS
  );
  return count >= SECOND_FACTOR_MAX_ATTEMPTS;
}

export async function clearSettingsCodeFailures(accountId: number): Promise<void> {
  await keyValue().del(`sf:acct:settings:${String(accountId)}`);
}

export async function closeSecondFactorRedis(): Promise<void> {
  if (connection === null) {
    return;
  }
  const current = connection;
  connection = null;
  opening = null;
  if (current.status === 'ready' || current.status === 'connecting') {
    await current.quit();
  } else {
    current.disconnect();
  }
}

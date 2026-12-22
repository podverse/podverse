import type { KeyvaldbConfig } from '@workers/config/index.js';
import { getLoggerService } from '@workers/factories/loggerService.js';
import type { Redis } from 'ioredis';

let keyvaldb: Redis | null = null;
let defaultCacheExpiration: number | null = null;

export const initKeyvaldb = (client: Redis, config: KeyvaldbConfig): void => {
  keyvaldb = client;
  defaultCacheExpiration = config.cacheExpiration;

  let connectionErrorLogged = false;

  keyvaldb.on('error', (err: Error) => {
    if (!connectionErrorLogged) {
      connectionErrorLogged = true;
      getLoggerService().debug(`KeyValDB connection error: ${err.message}`);
    }
  });

  keyvaldb.on('connect', () => {
    connectionErrorLogged = false;
  });
};

const getKeyvaldb = (): Redis => {
  if (!keyvaldb) {
    throw new Error('KeyValDB not initialized; call initKeyvaldb in workers startup');
  }
  return keyvaldb;
};

export async function cacheGetJson(key: string): Promise<unknown> {
  try {
    const val = await getKeyvaldb().get(key);
    if (!val) {
      return null;
    }
    const parsed: unknown = JSON.parse(val);
    return parsed;
  } catch {
    return null;
  }
}

export async function cacheSetJson<T>(
  key: string,
  value: T,
  expiration: number | null = defaultCacheExpiration
): Promise<void> {
  try {
    const ttl = expiration ?? 0;
    const str = JSON.stringify(value);
    if (ttl > 0) {
      await getKeyvaldb().set(key, str, 'EX', ttl);
    } else {
      await getKeyvaldb().set(key, str);
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      getLoggerService().debug('KeyValDB cacheSetJson failed', {
        key,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

export async function testKeyvaldbConnection(): Promise<boolean> {
  try {
    const pingPromise = getKeyvaldb().ping();
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Connection test timeout')), 5000);
    });
    await Promise.race([pingPromise, timeoutPromise]);
    return true;
  } catch (error) {
    console.error('KeyValDB connection test failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

export async function waitForKeyvaldbConnection(timeoutMs = 5000): Promise<boolean> {
  const client = getKeyvaldb();
  if (client.status === 'ready') {
    return true;
  }

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve(false);
    }, timeoutMs);

    const onReady = () => {
      cleanup();
      resolve(true);
    };

    const onError = () => {
      cleanup();
      resolve(false);
    };

    const cleanup = () => {
      clearTimeout(timer);
      client.off('ready', onReady);
      client.off('error', onError);
      client.off('end', onError);
    };

    client.on('ready', onReady);
    client.on('error', onError);
    client.on('end', onError);
  });
}

import net from 'node:net';

const isSandboxContainer = (): boolean => process.env.ORG_SANDBOX_CONTAINER === '1';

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
    host:
      process.env.TEST_DB_HOST ??
      process.env.DB_HOST ??
      (isSandboxContainer() ? 'podverse_local_db' : 'localhost'),
    port: Number(process.env.TEST_DB_PORT ?? process.env.DB_PORT ?? '5432'),
    user: process.env.SEED_DB_USER ?? 'podverse_app_read_write',
    password: process.env.SEED_DB_PASSWORD ?? process.env.TEST_DB_APP_READ_WRITE_PASSWORD ?? 'test',
    database: process.env.TEST_DB_NAME ?? process.env.DB_APP_NAME ?? 'podverse_app_test',
  };
}

export type TestValkeyConfig = {
  host: string;
  port: number;
  password: string;
  db: string;
};

/** Shared slot-scoped Valkey connection and logical DB used by the E2E API. */
export function getTestValkeyConfig(): TestValkeyConfig {
  return {
    host:
      process.env.TEST_KEYVALDB_HOST ??
      process.env.KEYVALDB_HOST ??
      (isSandboxContainer() ? 'podverse_local_keyvaldb' : '127.0.0.1'),
    port: Number(
      process.env.TEST_KEYVALDB_PORT ??
        process.env.KEYVALDB_PORT ??
        process.env.VALKEY_PORT ??
        '6379'
    ),
    password: process.env.TEST_KEYVALDB_PASSWORD ?? process.env.KEYVALDB_PASSWORD ?? 'test',
    db: process.env.TEST_KEYVALDB_DB ?? process.env.KEYVALDB_DB ?? '1',
  };
}

export type RespValue = string | number | null | RespValue[];

/** Encode a Redis/Valkey RESP command array without a client dependency. */
export function encodeValkeyCommand(args: readonly string[]): string {
  const parts = [`*${args.length}\r\n`];
  for (const arg of args) {
    parts.push(`$${Buffer.byteLength(arg)}\r\n${arg}\r\n`);
  }
  return parts.join('');
}

/** Parse one complete RESP reply from `buffer` starting at `offset`. */
export function parseValkeyReply(
  buffer: Buffer,
  offset = 0
): { value: RespValue; next: number } | null {
  if (offset >= buffer.length) {
    return null;
  }
  const lineEnd = buffer.indexOf('\r\n', offset);
  if (lineEnd === -1) {
    return null;
  }
  const prefix = buffer.toString('utf8', offset, offset + 1);
  const line = buffer.subarray(offset + 1, lineEnd).toString('utf8');

  if (prefix === '+') {
    return { value: line, next: lineEnd + 2 };
  }
  if (prefix === '-') {
    throw new Error(`Valkey error: ${line}`);
  }
  if (prefix === ':') {
    return { value: Number.parseInt(line, 10), next: lineEnd + 2 };
  }
  if (prefix === '$') {
    const length = Number.parseInt(line, 10);
    if (length === -1) {
      return { value: null, next: lineEnd + 2 };
    }
    const start = lineEnd + 2;
    const end = start + length;
    if (buffer.length < end + 2) {
      return null;
    }
    return { value: buffer.subarray(start, end).toString('utf8'), next: end + 2 };
  }
  if (prefix === '*') {
    const count = Number.parseInt(line, 10);
    if (count === -1) {
      return { value: null, next: lineEnd + 2 };
    }
    const items: RespValue[] = [];
    let next = lineEnd + 2;
    for (let index = 0; index < count; index += 1) {
      const parsed = parseValkeyReply(buffer, next);
      if (!parsed) {
        return null;
      }
      items.push(parsed.value);
      next = parsed.next;
    }
    return { value: items, next };
  }
  throw new Error(`Unexpected Valkey reply prefix: ${prefix}`);
}

export function runValkeyCommand(
  config: TestValkeyConfig,
  command: readonly string[]
): Promise<RespValue> {
  const commands: string[][] = [];
  if (config.password !== '') {
    commands.push(['AUTH', config.password]);
  }
  commands.push(['SELECT', config.db]);
  commands.push([...command]);
  const expected = commands.length;

  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: config.host, port: config.port });
    const replies: RespValue[] = [];
    let buffer = Buffer.alloc(0);
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (error?: Error): void => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      socket.destroy();
      if (error) {
        reject(error);
      } else {
        resolve(replies[replies.length - 1] ?? null);
      }
    };

    timer = setTimeout(() => {
      finish(new Error(`Valkey command timed out at ${config.host}:${config.port}`));
    }, 5000);

    socket.on('connect', () => {
      socket.write(commands.map((args) => encodeValkeyCommand(args)).join(''));
    });
    socket.on('data', (chunk) => {
      const data =
        typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : Buffer.from(chunk);
      buffer = Buffer.concat([buffer, data]);
      try {
        while (replies.length < expected) {
          const parsed = parseValkeyReply(buffer, 0);
          if (!parsed) {
            break;
          }
          replies.push(parsed.value);
          buffer = buffer.subarray(parsed.next);
        }
        if (replies.length >= expected) {
          finish();
        }
      } catch (error) {
        finish(error instanceof Error ? error : new Error(String(error)));
      }
    });
    socket.on('error', (error) => finish(error));
  });
}

/** Delete all keys matching `pattern` in the slot Valkey DB, without docker exec. */
export async function deleteValkeyKeysByPattern(
  config: TestValkeyConfig,
  pattern: string
): Promise<number> {
  let cursor = '0';
  const keys: string[] = [];
  do {
    const reply = await runValkeyCommand(config, [
      'SCAN',
      cursor,
      'MATCH',
      pattern,
      'COUNT',
      '500',
    ]);
    if (!Array.isArray(reply) || reply.length < 2) {
      throw new Error('Unexpected Valkey SCAN reply');
    }
    cursor = String(reply[0] ?? '0');
    const batch = reply[1];
    if (Array.isArray(batch)) {
      for (const key of batch) {
        if (typeof key === 'string') {
          keys.push(key);
        }
      }
    }
  } while (cursor !== '0');

  let deleted = 0;
  const batchSize = 100;
  for (let index = 0; index < keys.length; index += batchSize) {
    const batch = keys.slice(index, index + batchSize);
    const reply = await runValkeyCommand(config, ['DEL', ...batch]);
    if (typeof reply === 'number') {
      deleted += reply;
    }
  }
  return deleted;
}

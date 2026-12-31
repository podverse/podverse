import net from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import {
  deleteValkeyKeysByPattern,
  encodeValkeyCommand,
  parseValkeyReply,
  runValkeyCommand,
} from '../../e2e/helpers/testDbEnv';

const servers: net.Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function startServer(replies: string[][]): Promise<number> {
  let connectionIndex = 0;
  const server = net.createServer((socket) => {
    const chunksForConnection = replies[connectionIndex] ?? [];
    connectionIndex += 1;
    socket.on('data', () => {
      for (const chunk of chunksForConnection) {
        socket.write(chunk);
      }
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('Expected a TCP server address');
  }
  return address.port;
}

describe('E2E Valkey helper', () => {
  it('encodes RESP command arrays', () => {
    expect(encodeValkeyCommand(['SCAN', '0', 'MATCH', 'key:*'])).toBe(
      '*4\r\n$4\r\nSCAN\r\n$1\r\n0\r\n$5\r\nMATCH\r\n$5\r\nkey:*\r\n'
    );
  });

  it('parses nested replies and returns null for incomplete buffers', () => {
    const buffer = Buffer.from('*2\r\n$1\r\n0\r\n*1\r\n$3\r\nkey\r\n');
    const parsed = parseValkeyReply(buffer, 0);
    expect(parsed?.value).toEqual(['0', ['key']]);
    expect(parsed?.next).toBe(buffer.length);
    expect(parseValkeyReply(Buffer.from('*1\r\n$3\r\nke'), 0)).toBeNull();
  });

  it('runs AUTH/SELECT/command over RESP', async () => {
    const port = await startServer([['+OK\r\n+OK\r\n+PONG\r\n']]);
    const config = { host: '127.0.0.1', port, password: 'test', db: '3' };
    await expect(runValkeyCommand(config, ['PING'])).resolves.toBe('PONG');
  });

  it('parses a RESP reply split across multiple data chunks', async () => {
    const server = net.createServer((socket) => {
      socket.on('data', () => {
        socket.write('+OK\r\n+OK\r\n+P');
        setTimeout(() => {
          socket.write('ONG\r\n');
        }, 20);
      });
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (address === null || typeof address === 'string') {
      throw new Error('Expected a TCP server address');
    }
    const config = { host: '127.0.0.1', port: address.port, password: 'test', db: '3' };
    await expect(runValkeyCommand(config, ['PING'])).resolves.toBe('PONG');
  });

  it('deletes keys returned by SCAN across replies', async () => {
    const port = await startServer([
      [
        '+OK\r\n+OK\r\n*2\r\n$1\r\n0\r\n*2\r\n$5\r\nkey:1\r\n$5\r\nkey:2\r\n',
      ],
      ['+OK\r\n+OK\r\n:2\r\n'],
    ]);
    const config = { host: '127.0.0.1', port, password: 'test', db: '3' };
    await expect(deleteValkeyKeysByPattern(config, 'key:*')).resolves.toBe(2);
  });
});

import assert from 'node:assert/strict';
import net from 'node:net';
import { test } from 'node:test';

import { checkPort } from './check-port.mjs';

test('checkPort returns true for a listening TCP server and false for a closed port', async () => {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  try {
    assert.equal(await checkPort('127.0.0.1', address.port), true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  assert.equal(await checkPort('127.0.0.1', address.port), false);
});

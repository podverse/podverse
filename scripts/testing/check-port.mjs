#!/usr/bin/env node
/** Check whether a TCP endpoint accepts connections (container-safe test-service scripts). */
import net from 'node:net';
import { fileURLToPath } from 'node:url';

export function checkPort(host, port, timeoutMs = 1000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.on('connect', () => finish(true));
    socket.on('error', () => finish(false));
    socket.on('timeout', () => finish(false));
    socket.connect(Number(port), host);
  });
}

async function main() {
  const host = process.argv[2];
  const port = Number(process.argv[3]);
  if (!host || !Number.isInteger(port) || port <= 0) {
    console.error('Usage: check-port.mjs <host> <port>');
    process.exit(2);
  }
  const ok = await checkPort(host, port);
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}

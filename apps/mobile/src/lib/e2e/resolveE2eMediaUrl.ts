import { Platform } from 'react-native';

import { readCustomApiBaseUrlOverride } from '../../config/customApiEndpoint';
import { isMobileE2eFromEnv, selectMobileApiBaseUrl } from '../../config/env';

const TEST_ASSETS_PORT = '2111';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

const isLoopbackHost = (hostname: string): boolean => LOOPBACK_HOSTS.has(hostname);

/**
 * Host the phone uses for this Mac. Loopback means the simulator, which can open localhost
 * itself. A LAN address means a physical device, which cannot.
 */
const reachableDevHost = (): string | null => {
  const raw = readCustomApiBaseUrlOverride() ?? selectMobileApiBaseUrl().value;
  if (raw === null) {
    return null;
  }
  try {
    const hostname = new URL(raw).hostname;
    return isLoopbackHost(hostname) ? null : hostname;
  } catch {
    return null;
  }
};

/**
 * Corpus artwork and audio (`make serve` on port 4300, and other localhost media) are stored
 * as loopback URLs. On a phone whose API address is this Mac's LAN host, load them from that
 * host and keep the original port. The simulator's API address is loopback, so those URLs stay.
 */
const rewriteLoopbackToReachableHost = (url: string): string => {
  const host = reachableDevHost();
  if (host === null) {
    return url;
  }
  try {
    const parsed = new URL(url);
    if (!isLoopbackHost(parsed.hostname)) {
      return url;
    }
    parsed.hostname = host;
    return parsed.toString();
  } catch {
    return url;
  }
};

/**
 * Seed / API fixture enclosure and artwork URLs use `http://localhost:2111/...` (web parity).
 * Under EXPO_PUBLIC_MOBILE_E2E=1, rewrite loopback host so device networking works:
 * - Android emulator: `10.0.2.2` (host loopback)
 * - iOS simulator: `127.0.0.1` (AVPlayer often prefers IPv4; Node `localhost` bind
 *   is frequently IPv6-only `[::1]`, which mobile E2E avoids via BIND_ADDRESS=0.0.0.0)
 */
export function resolveE2eMediaUrl(url: string): string {
  const reached = rewriteLoopbackToReachableHost(url);
  if (!isMobileE2eFromEnv()) {
    return reached;
  }

  try {
    const parsed = new URL(reached);
    const port = parsed.port === '' ? (parsed.protocol === 'https:' ? '443' : '80') : parsed.port;
    if (!isLoopbackHost(parsed.hostname) || port !== TEST_ASSETS_PORT) {
      return reached;
    }

    parsed.hostname = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
    return parsed.toString();
  } catch {
    return reached;
  }
}

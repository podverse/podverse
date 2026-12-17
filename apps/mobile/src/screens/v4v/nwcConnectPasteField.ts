import { parseNwcConnectionString } from '@podverse/v4v-btc-ln';

/**
 * Rules for the pasted wallet connection. It stays in the field only while this screen is
 * focused and the app is in the foreground. After that paste connects, the clipboard is cleared
 * when it still holds the same string. The clipboard text is compared and then dropped.
 *
 * A connection link is a NIP-47 `nostr+walletconnect://` URI: a wallet key, a secret, and a
 * relay. Anything else is not ready to send.
 */

/** True when the field holds a NIP-47 connection link this build can use. Empty is not ready. */
export function isNwcConnectionLink(value: string, allowInsecureRelay: boolean): boolean {
  return parseNwcConnectionString(value, { allowInsecureRelay }).ok;
}

export const NWC_CONNECT_PASTE_FIELD_PROPS = {
  autoCapitalize: 'none',
  autoComplete: 'off',
  autoCorrect: false,
  importantForAutofill: 'no',
  secureTextEntry: true,
  spellCheck: false,
  textContentType: 'none',
} as const;

export type NwcPasteFieldEvent =
  | { kind: 'edit'; value: string }
  | { kind: 'focus-lost' }
  | { kind: 'unmount' }
  | { kind: 'paste-settled' }
  | { kind: 'app-state'; nextState: string };

/** True when this event must drop the connection from the field. Typing does not. */
export function nwcPasteFieldEventClears(event: NwcPasteFieldEvent): boolean {
  switch (event.kind) {
    case 'edit':
      return false;
    case 'focus-lost':
    case 'unmount':
    case 'paste-settled':
      return true;
    case 'app-state':
      return event.nextState !== 'active';
    default: {
      const unexpected: never = event;
      return unexpected;
    }
  }
}

export function reduceNwcPasteField(value: string, event: NwcPasteFieldEvent): string {
  if (event.kind === 'edit') {
    return event.value;
  }
  return nwcPasteFieldEventClears(event) ? '' : value;
}

function pastedConnectionSucceeded(result: unknown): boolean {
  if (typeof result !== 'object' || result === null || !('outcome' in result)) {
    return false;
  }
  return result.outcome === 'connected';
}

/**
 * Reads the clipboard only after a successful paste connect. When the clipboard still equals
 * the pasted connection, replaces it with an empty string. A refused clipboard read resolves
 * without the connection text.
 */
export async function clearClipboardAfterPastedConnection(
  result: unknown,
  pasted: string,
  readClipboard: () => Promise<string>,
  clearClipboard: () => Promise<unknown>
): Promise<void> {
  if (!pastedConnectionSucceeded(result)) {
    return;
  }
  try {
    const clipboardText = await readClipboard();
    if (clipboardText === pasted) {
      await clearClipboard();
    }
  } catch {
    // The OS can refuse the clipboard. The connection stays, and the text is not reported.
  }
}

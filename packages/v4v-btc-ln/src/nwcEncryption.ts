/**
 * Chooses the NIP-47 encryption scheme from a wallet's info event (kind 13194) tags, the same way
 * `NWCClient` in `@getalby/sdk` 9.x chooses it on the first request. A null result means the wallet
 * lists no scheme the client supports, so the connection cannot be used.
 */

export type NwcEncryptionName = 'nip44_v2' | 'nip04';

const NWC_ENCRYPTION_TAG = 'encryption';
const NWC_VERSION_TAG = 'v';
const NWC_VERSION_WITH_NIP44 = '1.0';

const findTagValues = (tags: ReadonlyArray<readonly string[]>, name: string): string[] | null => {
  const tag = tags.find((entry) => entry[0] === name);
  if (tag === undefined) {
    return null;
  }
  return (tag[1] ?? '').split(' ');
};

/** Never throws. The first `encryption` tag replaces the default list; nip44_v2 wins over nip04. */
export function preferredNwcEncryption(
  tags: ReadonlyArray<readonly string[]>
): NwcEncryptionName | null {
  const encryptions = findTagValues(tags, NWC_ENCRYPTION_TAG);
  if (encryptions !== null) {
    if (encryptions.includes('nip44_v2')) {
      return 'nip44_v2';
    }
    if (encryptions.includes('nip04')) {
      return 'nip04';
    }
    return null;
  }

  const versions = findTagValues(tags, NWC_VERSION_TAG);
  if (versions !== null && versions.includes(NWC_VERSION_WITH_NIP44)) {
    return 'nip44_v2';
  }
  return 'nip04';
}

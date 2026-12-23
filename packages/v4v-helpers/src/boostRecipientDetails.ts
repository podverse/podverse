export type BoostRecipientDetailSource = {
  address: string;
  customKey?: string | null;
  customValue?: string | null;
  fee?: boolean;
  normalizedSplit: number;
  split?: number | null;
  type: string;
};

export type BoostRecipientDetailKind =
  'address' | 'customKey' | 'customValue' | 'fee' | 'split' | 'type';

export type BoostRecipientTypeKind = 'lightningAddress' | 'node' | 'other';

const trimmedOrEmpty = (value: string | null | undefined): string => {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim();
};

/** Compact row label: the name when it is present, otherwise the address. */
export const compactBoostRecipientLabel = (
  name: string | null | undefined,
  address: string
): string => {
  const trimmed = trimmedOrEmpty(name);
  return trimmed !== '' ? trimmed : address;
};

export const boostRecipientTypeKind = (type: string): BoostRecipientTypeKind => {
  if (type === 'lnaddress') {
    return 'lightningAddress';
  }
  if (type === 'node') {
    return 'node';
  }
  return 'other';
};

/**
 * Expanded value-tag fields. Address and type always appear. Fee appears only
 * when true, so a No fee is omitted. Custom key and custom value appear only
 * when present. Stored split appears when it differs from the normalized
 * percent already in the table.
 */
export const boostRecipientDetailKinds = (
  recipient: BoostRecipientDetailSource
): BoostRecipientDetailKind[] => {
  const kinds: BoostRecipientDetailKind[] = ['address', 'type'];
  if (recipient.fee === true) {
    kinds.push('fee');
  }
  if (trimmedOrEmpty(recipient.customKey) !== '') {
    kinds.push('customKey');
  }
  if (trimmedOrEmpty(recipient.customValue) !== '') {
    kinds.push('customValue');
  }
  if (
    recipient.split !== undefined &&
    recipient.split !== null &&
    recipient.split !== recipient.normalizedSplit
  ) {
    kinds.push('split');
  }
  return kinds;
};

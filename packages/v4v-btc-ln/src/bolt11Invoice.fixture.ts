/**
 * BOLT11 strings for payment-proof tests. The payment path does not import this module.
 */
import { createHash } from 'node:crypto';

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32_GENERATORS = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

export const TEST_PREIMAGE = '11'.repeat(32);
export const TEST_BOLT11_TIMESTAMP_SECONDS = 1496314658;
export const TEST_BOLT11_TIMESTAMP_MS = TEST_BOLT11_TIMESTAMP_SECONDS * 1000;
export const TEST_BOLT11_AMOUNT_MSAT = 250_000_000;
export const TEST_BOLT11_EXPIRY_SECONDS = 60;

export const TEST_PAYMENT_HASH = createHash('sha256')
  .update(Buffer.from(TEST_PREIMAGE, 'hex'))
  .digest('hex');

const bech32Polymod = (values: readonly number[]): number => {
  let chk = 1;
  for (const value of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ value;
    for (let i = 0; i < BECH32_GENERATORS.length; i += 1) {
      if ((top >>> i) & 1) {
        chk ^= BECH32_GENERATORS[i] ?? 0;
      }
    }
  }
  return chk >>> 0;
};

const bech32HrpExpand = (hrp: string): number[] => {
  const high: number[] = [];
  const low: number[] = [];
  for (let i = 0; i < hrp.length; i += 1) {
    const code = hrp.charCodeAt(i);
    high.push(code >> 5);
    low.push(code & 31);
  }
  return [...high, 0, ...low];
};

const bech32Checksum = (hrp: string, data: readonly number[]): number[] => {
  const values = [...bech32HrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0];
  const mod = bech32Polymod(values) ^ 1;
  const checksum: number[] = [];
  for (let i = 0; i < 6; i += 1) {
    checksum.push((mod >>> (5 * (5 - i))) & 31);
  }
  return checksum;
};

const bech32Encode = (hrp: string, data: readonly number[]): string => {
  let encoded = `${hrp}1`;
  for (const group of [...data, ...bech32Checksum(hrp, data)]) {
    const char = BECH32_CHARSET[group];
    if (char === undefined) {
      throw new Error('bech32 group out of range');
    }
    encoded += char;
  }
  return encoded;
};

const convertBits = (
  data: readonly number[],
  fromBits: number,
  toBits: number,
  pad: boolean
): number[] | null => {
  let acc = 0;
  let bits = 0;
  const converted: number[] = [];
  const maxValue = (1 << toBits) - 1;
  const maxAcc = (1 << (fromBits + toBits - 1)) - 1;
  for (const value of data) {
    if (value < 0 || value >> fromBits !== 0) {
      return null;
    }
    acc = ((acc << fromBits) | value) & maxAcc;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      converted.push((acc >> bits) & maxValue);
    }
  }
  if (pad) {
    if (bits > 0) {
      converted.push((acc << (toBits - bits)) & maxValue);
    }
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxValue) !== 0) {
    return null;
  }
  return converted;
};

const bytesFromHex = (hex: string): number[] => {
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error('payment hash must be 64 hex characters');
  }
  const bytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(Number.parseInt(hex.slice(i, i + 2), 16));
  }
  return bytes;
};

const paymentHashGroups = (hex: string): number[] => {
  const groups = convertBits(bytesFromHex(hex), 8, 5, true);
  if (groups === null || groups.length !== 52) {
    throw new Error('payment hash did not encode to 52 groups');
  }
  return groups;
};

const minimalGroups = (value: number): number[] => {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error('field value must be a non-negative integer');
  }
  const groups: number[] = [];
  let remaining = value;
  do {
    groups.push(remaining & 31);
    remaining = Math.floor(remaining / 32);
  } while (remaining > 0);
  groups.reverse();
  return groups;
};

const fixedGroups = (value: number, count: number): number[] => {
  const groups: number[] = [];
  let remaining = value;
  for (let i = 0; i < count; i += 1) {
    groups.push(remaining & 31);
    remaining = Math.floor(remaining / 32);
  }
  if (remaining !== 0) {
    throw new Error('field value does not fit');
  }
  groups.reverse();
  return groups;
};

const taggedField = (type: number, fieldData: readonly number[]): number[] => [
  type,
  (fieldData.length >> 5) & 31,
  fieldData.length & 31,
  ...fieldData,
];

export type BuildTestBolt11Options = {
  paymentHashes?: readonly string[];
  hrp?: string;
  timestampSeconds?: number;
  expirySeconds?: number | null;
};

/** A checksum-valid invoice. The signature groups are zeros; this reader does not check them. */
export const buildTestBolt11 = (options: BuildTestBolt11Options = {}): string => {
  const hrp = options.hrp ?? 'lnbc2500u';
  const timestampSeconds = options.timestampSeconds ?? TEST_BOLT11_TIMESTAMP_SECONDS;
  const expirySeconds =
    options.expirySeconds === undefined ? TEST_BOLT11_EXPIRY_SECONDS : options.expirySeconds;
  const paymentHashes = options.paymentHashes ?? [TEST_PAYMENT_HASH];
  const data = [...fixedGroups(timestampSeconds, 7)];
  for (const paymentHash of paymentHashes) {
    data.push(...taggedField(1, paymentHashGroups(paymentHash)));
  }
  if (expirySeconds !== null) {
    data.push(...taggedField(6, minimalGroups(expirySeconds)));
  }
  data.push(...Array.from({ length: 104 }, () => 0));
  return bech32Encode(hrp, data);
};

export const TEST_INVOICE = buildTestBolt11();

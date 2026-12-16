/**
 * Reads the parts of a BOLT11 invoice needed to decide whether it is safe to pay: the bech32
 * checksum, the amount in the human-readable part, the timestamp, the expiry tag, and the
 * payment hash.
 *
 * The secp256k1 signature is not verified and no node key is recovered. The checksum is the
 * integrity check this gate uses. The wallet still pays. The payment hash is tagged field `p`:
 * 52 five-bit groups, 32 bytes. An invoice without exactly one such hash is not payable.
 */

export type Bolt11InvoiceRefusal = 'unreadable' | 'amount_mismatch' | 'expired';

export type Bolt11InvoiceCheck =
  { ok: true; paymentHash: string } | { ok: false; reason: Bolt11InvoiceRefusal };

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32_GENERATORS = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const BECH32_CHECKSUM_LENGTH = 6;

const TIMESTAMP_GROUPS = 7;
const SIGNATURE_GROUPS = 104;
const TAG_HEADER_GROUPS = 3;
const PAYMENT_HASH_TAG_TYPE = 1;
const PAYMENT_HASH_GROUPS = 52;
const PAYMENT_HASH_BYTES = 32;
const EXPIRY_TAG_TYPE = 6;
const DEFAULT_EXPIRY_SECONDS = 3600n;

/** Longest match first, so `bcrt` wins over `bc` and `tbs` over `tb`. */
const CURRENCY_PREFIXES = ['bcrt', 'tbs', 'tb', 'bc'];

const MSAT_PER_BTC = 100_000_000_000n;
const AMOUNT_PATTERN = /^([0-9]+)([munp]?)$/;

type ReadBolt11Invoice = {
  amountMsat: bigint | null;
  timestampSeconds: bigint;
  expirySeconds: bigint;
  paymentHash: string;
};

/** BIP-173 convertbits. `pad` is false when leftover non-zero bits must be rejected. */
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

const bytesToHex = (bytes: readonly number[]): string => {
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
};

/** Tag `p` is 52 five-bit groups. Non-zero padding in the last four bits is not a hash. */
const paymentHashHex = (groups: readonly number[]): string | null => {
  if (groups.length !== PAYMENT_HASH_GROUPS) {
    return null;
  }
  const bytes = convertBits(groups, 5, 8, false);
  if (bytes === null || bytes.length !== PAYMENT_HASH_BYTES) {
    return null;
  }
  return bytesToHex(bytes);
};

const bech32Polymod = (values: number[]): number => {
  let chk = 1;
  for (const value of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ value;
    for (let i = 0; i < BECH32_GENERATORS.length; i++) {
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
  for (let i = 0; i < hrp.length; i++) {
    const code = hrp.charCodeAt(i);
    high.push(code >> 5);
    low.push(code & 31);
  }
  return [...high, 0, ...low];
};

/** BIP-173 bech32 with no length cap. Returns the data groups without the checksum. */
const decodeBech32 = (value: string): { hrp: string; data: number[] } | null => {
  const lower = value.toLowerCase();
  if (value !== lower && value !== value.toUpperCase()) {
    return null;
  }
  const separatorIndex = lower.lastIndexOf('1');
  if (separatorIndex < 1 || separatorIndex + 1 + BECH32_CHECKSUM_LENGTH > lower.length) {
    return null;
  }
  const hrp = lower.slice(0, separatorIndex);
  for (let i = 0; i < hrp.length; i++) {
    const code = hrp.charCodeAt(i);
    if (code < 33 || code > 126) {
      return null;
    }
  }
  const groups: number[] = [];
  for (const char of lower.slice(separatorIndex + 1)) {
    const group = BECH32_CHARSET.indexOf(char);
    if (group === -1) {
      return null;
    }
    groups.push(group);
  }
  if (bech32Polymod([...bech32HrpExpand(hrp), ...groups]) !== 1) {
    return null;
  }
  return { hrp, data: groups.slice(0, groups.length - BECH32_CHECKSUM_LENGTH) };
};

const groupsToBigInt = (groups: number[]): bigint => {
  let result = 0n;
  for (const group of groups) {
    result = (result << 5n) | BigInt(group);
  }
  return result;
};

const parseAmountMsat = (amount: string): { ok: true; msat: bigint | null } | { ok: false } => {
  if (amount === '') {
    return { ok: true, msat: null };
  }
  const match = AMOUNT_PATTERN.exec(amount);
  const digits = match?.[1];
  if (match === null || digits === undefined) {
    return { ok: false };
  }
  const value = BigInt(digits);
  switch (match[2]) {
    case '':
      return { ok: true, msat: value * MSAT_PER_BTC };
    case 'm':
      return { ok: true, msat: value * 100_000_000n };
    case 'u':
      return { ok: true, msat: value * 100_000n };
    case 'n':
      return { ok: true, msat: value * 100n };
    case 'p':
      return value % 10n === 0n ? { ok: true, msat: value / 10n } : { ok: false };
    default:
      return { ok: false };
  }
};

const readBolt11Invoice = (invoice: unknown): ReadBolt11Invoice | null => {
  if (typeof invoice !== 'string' || invoice === '') {
    return null;
  }
  const decoded = decodeBech32(invoice);
  if (decoded === null || !decoded.hrp.startsWith('ln')) {
    return null;
  }
  const afterLn = decoded.hrp.slice(2);
  const currency = CURRENCY_PREFIXES.find((prefix) => afterLn.startsWith(prefix));
  if (currency === undefined) {
    return null;
  }
  const amount = parseAmountMsat(afterLn.slice(currency.length));
  if (!amount.ok) {
    return null;
  }

  const { data } = decoded;
  const tagsEnd = data.length - SIGNATURE_GROUPS;
  if (tagsEnd < TIMESTAMP_GROUPS) {
    return null;
  }
  const timestampSeconds = groupsToBigInt(data.slice(0, TIMESTAMP_GROUPS));

  let expirySeconds: bigint | null = null;
  let paymentHash: string | null = null;
  let position = TIMESTAMP_GROUPS;
  while (position < tagsEnd) {
    if (position + TAG_HEADER_GROUPS > tagsEnd) {
      return null;
    }
    const type = data[position];
    const length = (data[position + 1] ?? 0) * 32 + (data[position + 2] ?? 0);
    const start = position + TAG_HEADER_GROUPS;
    const end = start + length;
    if (end > tagsEnd) {
      return null;
    }
    if (type === PAYMENT_HASH_TAG_TYPE) {
      if (paymentHash !== null) {
        return null;
      }
      paymentHash = paymentHashHex(data.slice(start, end));
      if (paymentHash === null) {
        return null;
      }
    }
    if (type === EXPIRY_TAG_TYPE) {
      if (expirySeconds !== null) {
        return null;
      }
      expirySeconds = groupsToBigInt(data.slice(start, end));
    }
    position = end;
  }
  if (paymentHash === null) {
    return null;
  }

  return {
    amountMsat: amount.msat,
    timestampSeconds,
    expirySeconds: expirySeconds ?? DEFAULT_EXPIRY_SECONDS,
    paymentHash,
  };
};

const isExpired = (read: ReadBolt11Invoice, nowMs: number): boolean => {
  if (!Number.isFinite(nowMs)) {
    return true;
  }
  const expiresAtMs = (read.timestampSeconds + read.expirySeconds) * 1000n;
  if (expiresAtMs > BigInt(Number.MAX_SAFE_INTEGER)) {
    return false;
  }
  return nowMs >= Number(expiresAtMs);
};

/**
 * Decides whether a BOLT11 invoice may be paid for `amountMsat` at `nowMs`. The invoice must be
 * readable, carry exactly one payment hash, carry exactly that amount, and not be past its expiry
 * instant. `paymentHash` is lowercase hex. Never throws.
 */
export const checkBolt11InvoicePayable = ({
  invoice,
  amountMsat,
  nowMs,
}: {
  invoice: string;
  amountMsat: number;
  nowMs: number;
}): Bolt11InvoiceCheck => {
  const read = readBolt11Invoice(invoice);
  if (read === null) {
    return { ok: false, reason: 'unreadable' };
  }
  if (
    !Number.isSafeInteger(amountMsat) ||
    amountMsat <= 0 ||
    read.amountMsat === null ||
    BigInt(amountMsat) !== read.amountMsat
  ) {
    return { ok: false, reason: 'amount_mismatch' };
  }
  if (isExpired(read, nowMs)) {
    return { ok: false, reason: 'expired' };
  }
  return { ok: true, paymentHash: read.paymentHash };
};

export const bolt11InvoiceRefusalMessage = (reason: Bolt11InvoiceRefusal): string => {
  switch (reason) {
    case 'unreadable':
      return 'Lightning invoice could not be read.';
    case 'amount_mismatch':
      return 'Lightning invoice amount does not match the payment.';
    case 'expired':
      return 'Lightning invoice has expired.';
  }
};

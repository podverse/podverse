import { describe, expect, it } from 'vitest';

import { nwcKeysendTlvRecords } from './nwcKeysendTlv.js';

describe('nwcKeysendTlvRecords', () => {
  it.each([
    ['undefined', undefined],
    ['an empty object', {}],
  ])('returns no records for %s', (_label, customRecords) => {
    expect(nwcKeysendTlvRecords(customRecords)).toEqual({ ok: true, records: [] });
  });

  it('hex-encodes the boost record as lowercase UTF-8 under its numeric type', () => {
    expect(nwcKeysendTlvRecords({ '7629169': '{"action":"boost"}' })).toEqual({
      ok: true,
      records: [{ type: 7629169, value: '7b22616374696f6e223a22626f6f7374227d' }],
    });
  });

  it.each([
    ['hi', '6869'],
    ['é', 'c3a9'],
    ['', ''],
  ])('encodes %j as UTF-8 bytes', (value, hex) => {
    expect(nwcKeysendTlvRecords({ '696969': value })).toEqual({
      ok: true,
      records: [{ type: 696969, value: hex }],
    });
  });

  it('keeps Object.entries order for two keys', () => {
    const customRecords = { '7629169': 'boost', '696969': 'custom' };
    const expectedTypes = Object.entries(customRecords).map(([key]) => Number(key));

    const result = nwcKeysendTlvRecords(customRecords);

    expect(result.ok).toBe(true);
    expect(result.ok ? result.records.map((record) => record.type) : []).toEqual(expectedTypes);
  });

  it('accepts type 0', () => {
    expect(nwcKeysendTlvRecords({ '0': 'hi' })).toEqual({
      ok: true,
      records: [{ type: 0, value: '6869' }],
    });
  });

  it.each(['7629169abc', '08', '-1', '', '9007199254740993'])(
    'refuses the whole set for key %j',
    (key) => {
      expect(nwcKeysendTlvRecords({ '7629169': 'boost', [key]: 'x' })).toEqual({ ok: false });
    }
  );
});

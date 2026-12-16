import { describe, expect, it } from 'vitest';

import { buildTestBolt11 } from './bolt11Invoice.fixture.js';
import type { Bolt11InvoiceRefusal } from './bolt11Invoice.js';
import { bolt11InvoiceRefusalMessage, checkBolt11InvoicePayable } from './bolt11Invoice.js';

/** BOLT 11 example payment hash. The pico invoice below uses a different hash. */
const SPEC_PAYMENT_HASH = '0001020304050607080900010203040506070809000102030405060708090102';
const PICO_PAYMENT_HASH = '462264ede7e14047e9b249da94fefc47f41f7d02ee9b091815a5506bc8abf75f';

const COFFEE =
  'lnbc2500u1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq5xysxxatsyp3k7enxv4jsxqzpu9qrsgquk0rl77nj30yxdy8j9vdx85fkpmdla2087ne0xh8nhedh8w27kyke0lp53ut353s06fv3qfegext0eh0ymjpf39tuven09sam30g4vgpfna3rh';
const HASHED_DESCRIPTION =
  'lnbc20m1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqhp58yjmdan79s6qqdhdzgynm4zwqd5d7xmw5fk98klysy043l2ahrqs9qrsgq7ea976txfraylvgzuxs8kgcw23ezlrszfnh8r6qtfpr6cxga50aj6txm9rxrydzd06dfeawfk6swupvz4erwnyutnjq7x39ymw6j38gp7ynn44';
const DONATION =
  'lnbc1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdpl2pkx2ctnv5sxxmmwwd5kgetjypeh2ursdae8g6twvus8g6rfwvs8qun0dfjkxaq9qrsgq357wnc5r2ueh7ck6q93dj32dlqnls087fxdwk8qakdyafkq3yap9us6v52vjjsrvywa6rt52cm9r9zqt8r2t7mlcwspyetp5h2tztugp9lfyql';
const PICO =
  'lnbc9678785340p1pwmna7lpp5gc3xfm08u9qy06djf8dfflhugl6p7lgza6dsjxq454gxhj9t7a0sd8dgfkx7cmtwd68yetpd5s9xar0wfjn5gpc8qhrsdfq24f5ggrxdaezqsnvda3kkum5wfjkzmfqf3jkgem9wgsyuctwdus9xgrcyqcjcgpzgfskx6eqf9hzqnteypzxz7fzypfhg6trddjhygrcyqezcgpzfysywmm5ypxxjemgw3hxjmn8yptk7untd9hxwg3q2d6xjcmtv4ezq7pqxgsxzmnyyqcjqmt0wfjjq6t5v4khxsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygsxqyjw5qcqp2rzjq0gxwkzc8w6323m55m4jyxcjwmy7stt9hwkwe2qxmy8zpsgg7jcuwz87fcqqeuqqqyqqqqlgqqqqn3qq9q9qrsgqrvgkpnmps664wgkp43l22qsgdw4ve24aca4nymnxddlnp8vh9v2sdxlu5ywdxefsfvm0fq3sesf08uf6q9a2ke0hc9j6z6wlxg5z5kqpu2v9wz';
const TESTNET =
  'lntb20m1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygshp58yjmdan79s6qqdhdzgynm4zwqd5d7xmw5fk98klysy043l2ahrqspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqfpp3x9et2e20v6pu37c5d9vax37wxq72un989qrsgqdj545axuxtnfemtpwkc45hx9d2ft7x04mt8q7y6t0k2dge9e7h8kpy9p34ytyslj3yu569aalz2xdk8xkd7ltxqld94u8h2esmsmacgpghe9k8';
const REGTEST =
  'lnbcrt20m1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqhp58yjmdan79s6qqdhdzgynm4zwqd5d7xmw5fk98klysy043l2ahrqs9qrsgq7ea976txfraylvgzuxs8kgcw23ezlrszfnh8r6qtfpr6cxga50aj6txm9rxrydzd06dfeawfk6swupvz4erwnyutnjq7x39ymw6j38gpkwha3a';
const SIGNET =
  'lntbs20m1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqhp58yjmdan79s6qqdhdzgynm4zwqd5d7xmw5fk98klysy043l2ahrqs9qrsgq7ea976txfraylvgzuxs8kgcw23ezlrszfnh8r6qtfpr6cxga50aj6txm9rxrydzd06dfeawfk6swupvz4erwnyutnjq7x39ymw6j38gpmaeyqv';
const BAD_MULTIPLIER =
  'lnbc2500x1pvjluezpp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq5xysxxatsyp3k7enxv4jsxqzpusp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygs9qrsgqrrzc4cvfue4zp3hggxp47ag7xnrlr8vgcmkjxk3j5jqethnumgkpqp23z9jclu3v0a7e0aruz366e9wqdykw6dxhdzcjjhldxq0w6wgqcnu43j';
const SUB_MILLISATOSHI =
  'lnbc2500000001p1pvjluezpp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq5xysxxatsyp3k7enxv4jsxqzpusp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygs9qrsgq0lzc236j96a95uv0m3umg28gclm5lqxtqqwk32uuk4k6673k6n5kfvx3d2h8s295fad45fdhmusm8sjudfhlf6dcsxmfvkeywmjdkxcp99202x';

const EXAMPLE_TIMESTAMP = 1496314658;
const PICO_TIMESTAMP = 1572468703;
const COFFEE_MSAT = 250_000_000;
const TWENTY_MILLI_MSAT = 2_000_000_000;
const PICO_MSAT = 967_878_534;

const atSecond = (seconds: number): number => seconds * 1000;

const withLastCharacterChanged = (invoice: string): string => {
  const last = invoice.slice(-1);
  return `${invoice.slice(0, -1)}${last === 'q' ? 'p' : 'q'}`;
};

const mixedCase = (invoice: string): string =>
  `${invoice.slice(0, 4).toUpperCase()}${invoice.slice(4)}`;

const expectRefusal = (
  params: { invoice: string; amountMsat: number; nowMs: number },
  reason: Bolt11InvoiceRefusal
) => {
  expect(checkBolt11InvoicePayable(params)).toEqual({ ok: false, reason });
};

describe('checkBolt11InvoicePayable', () => {
  it('pays each published network example when the amount matches at its timestamp', () => {
    const payable: Array<{
      invoice: string;
      amountMsat: number;
      timestamp: number;
      paymentHash: string;
    }> = [
      {
        invoice: COFFEE,
        amountMsat: COFFEE_MSAT,
        timestamp: EXAMPLE_TIMESTAMP,
        paymentHash: SPEC_PAYMENT_HASH,
      },
      {
        invoice: HASHED_DESCRIPTION,
        amountMsat: TWENTY_MILLI_MSAT,
        timestamp: EXAMPLE_TIMESTAMP,
        paymentHash: SPEC_PAYMENT_HASH,
      },
      {
        invoice: PICO,
        amountMsat: PICO_MSAT,
        timestamp: PICO_TIMESTAMP,
        paymentHash: PICO_PAYMENT_HASH,
      },
      {
        invoice: TESTNET,
        amountMsat: TWENTY_MILLI_MSAT,
        timestamp: EXAMPLE_TIMESTAMP,
        paymentHash: SPEC_PAYMENT_HASH,
      },
      {
        invoice: REGTEST,
        amountMsat: TWENTY_MILLI_MSAT,
        timestamp: EXAMPLE_TIMESTAMP,
        paymentHash: SPEC_PAYMENT_HASH,
      },
      {
        invoice: SIGNET,
        amountMsat: TWENTY_MILLI_MSAT,
        timestamp: EXAMPLE_TIMESTAMP,
        paymentHash: SPEC_PAYMENT_HASH,
      },
    ];
    for (const { invoice, amountMsat, timestamp, paymentHash } of payable) {
      expect(
        checkBolt11InvoicePayable({ invoice, amountMsat, nowMs: atSecond(timestamp) })
      ).toEqual({ ok: true, paymentHash });
    }
  });

  it('pays up to the last second before expiry and refuses at the expiry instant', () => {
    expect(
      checkBolt11InvoicePayable({
        invoice: COFFEE,
        amountMsat: COFFEE_MSAT,
        nowMs: atSecond(EXAMPLE_TIMESTAMP + 59),
      })
    ).toEqual({ ok: true, paymentHash: SPEC_PAYMENT_HASH });
    expectRefusal(
      { invoice: COFFEE, amountMsat: COFFEE_MSAT, nowMs: atSecond(EXAMPLE_TIMESTAMP + 60) },
      'expired'
    );
  });

  it('uses a one-hour expiry when the invoice has no expiry tag', () => {
    expect(
      checkBolt11InvoicePayable({
        invoice: HASHED_DESCRIPTION,
        amountMsat: TWENTY_MILLI_MSAT,
        nowMs: atSecond(EXAMPLE_TIMESTAMP + 3599),
      })
    ).toEqual({ ok: true, paymentHash: SPEC_PAYMENT_HASH });
    expectRefusal(
      {
        invoice: HASHED_DESCRIPTION,
        amountMsat: TWENTY_MILLI_MSAT,
        nowMs: atSecond(EXAMPLE_TIMESTAMP + 3600),
      },
      'expired'
    );
  });

  it('treats a clock that is not a finite number as expired', () => {
    expectRefusal({ invoice: COFFEE, amountMsat: COFFEE_MSAT, nowMs: Number.NaN }, 'expired');
  });

  it('reads an all-uppercase invoice and refuses a mixed-case one', () => {
    const nowMs = atSecond(EXAMPLE_TIMESTAMP);
    expect(
      checkBolt11InvoicePayable({ invoice: COFFEE.toUpperCase(), amountMsat: COFFEE_MSAT, nowMs })
    ).toEqual({ ok: true, paymentHash: SPEC_PAYMENT_HASH });
    expectRefusal({ invoice: mixedCase(COFFEE), amountMsat: COFFEE_MSAT, nowMs }, 'unreadable');
  });

  it('refuses an invoice for a higher or a lower amount', () => {
    const nowMs = atSecond(EXAMPLE_TIMESTAMP);
    expectRefusal({ invoice: COFFEE, amountMsat: 250_000_001, nowMs }, 'amount_mismatch');
    expectRefusal({ invoice: COFFEE, amountMsat: 249_999_999, nowMs }, 'amount_mismatch');
  });

  it('reads one payment hash and refuses an invoice that does not have exactly one', () => {
    const nowMs = atSecond(EXAMPLE_TIMESTAMP);
    const payable = buildTestBolt11({ paymentHashes: [SPEC_PAYMENT_HASH] });
    expect(checkBolt11InvoicePayable({ invoice: payable, amountMsat: COFFEE_MSAT, nowMs })).toEqual(
      { ok: true, paymentHash: SPEC_PAYMENT_HASH }
    );
    expect(checkBolt11InvoicePayable({ invoice: COFFEE, amountMsat: COFFEE_MSAT, nowMs })).toEqual({
      ok: true,
      paymentHash: SPEC_PAYMENT_HASH,
    });

    const missing = buildTestBolt11({ paymentHashes: [] });
    expectRefusal({ invoice: missing, amountMsat: COFFEE_MSAT, nowMs }, 'unreadable');
    const doubled = buildTestBolt11({ paymentHashes: [SPEC_PAYMENT_HASH, SPEC_PAYMENT_HASH] });
    expectRefusal({ invoice: doubled, amountMsat: COFFEE_MSAT, nowMs }, 'unreadable');
  });

  it('refuses an invoice with no amount', () => {
    expectRefusal(
      { invoice: DONATION, amountMsat: COFFEE_MSAT, nowMs: atSecond(EXAMPLE_TIMESTAMP) },
      'amount_mismatch'
    );
  });

  it('refuses a requested amount that is not a positive safe integer', () => {
    const nowMs = atSecond(EXAMPLE_TIMESTAMP);
    for (const amountMsat of [0, -1, 1.5, Number.NaN]) {
      expectRefusal({ invoice: COFFEE, amountMsat, nowMs }, 'amount_mismatch');
    }
  });

  it('reports the amount mismatch before the expiry on an expired invoice', () => {
    expectRefusal(
      { invoice: COFFEE, amountMsat: 1000, nowMs: atSecond(EXAMPLE_TIMESTAMP + 60) },
      'amount_mismatch'
    );
  });

  it('refuses strings that are not a readable BOLT11 invoice', () => {
    const nowMs = atSecond(EXAMPLE_TIMESTAMP);
    const unreadable = [
      'lnbc1test',
      '',
      `lightning:${COFFEE}`,
      withLastCharacterChanged(COFFEE),
      BAD_MULTIPLIER,
      SUB_MILLISATOSHI,
    ];
    for (const invoice of unreadable) {
      expectRefusal({ invoice, amountMsat: COFFEE_MSAT, nowMs }, 'unreadable');
    }
  });
});

describe('bolt11InvoiceRefusalMessage', () => {
  it('gives each refusal its fixed sentence without the invoice text', () => {
    const messages: Array<[Bolt11InvoiceRefusal, string]> = [
      ['unreadable', 'Lightning invoice could not be read.'],
      ['amount_mismatch', 'Lightning invoice amount does not match the payment.'],
      ['expired', 'Lightning invoice has expired.'],
    ];
    for (const [reason, message] of messages) {
      expect(bolt11InvoiceRefusalMessage(reason)).toBe(message);
      expect(bolt11InvoiceRefusalMessage(reason)).not.toContain('lnbc');
    }
  });
});

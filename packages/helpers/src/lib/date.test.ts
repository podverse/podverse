import { describe, expect, it } from 'vitest';

import {
  addUtcMonthsClamped,
  formatDateAbbrev,
  formatDateTimeAbbrev,
  formatDateTimeAbbrevOrFallback,
  formatRelativeTimeLabel,
  fromDatetimeLocalInputValue,
  getRelativeTimeParts,
  laterOfDates,
  toDatetimeLocalInputValue,
  toEpochMsOrNull,
} from './date.js';

describe('addUtcMonthsClamped', () => {
  it('adds whole calendar months in UTC', () => {
    const base = new Date('2026-01-15T12:34:56.789Z');
    const result = addUtcMonthsClamped(base, 1);
    expect(result.toISOString()).toBe('2026-02-15T12:34:56.789Z');
  });

  it('clamps Jan 31 + 1 month to Feb 28 in non-leap years', () => {
    const base = new Date('2026-01-31T00:00:00.000Z');
    const result = addUtcMonthsClamped(base, 1);
    expect(result.toISOString()).toBe('2026-02-28T00:00:00.000Z');
  });

  it('clamps Jan 31 + 1 month to Feb 29 in leap years', () => {
    const base = new Date('2024-01-31T00:00:00.000Z');
    const result = addUtcMonthsClamped(base, 1);
    expect(result.toISOString()).toBe('2024-02-29T00:00:00.000Z');
  });

  it('rolls over the year when adding months crosses December', () => {
    const base = new Date('2026-11-15T00:00:00.000Z');
    const result = addUtcMonthsClamped(base, 3);
    expect(result.toISOString()).toBe('2027-02-15T00:00:00.000Z');
  });

  it('preserves UTC time-of-day across the addition', () => {
    const base = new Date('2026-03-10T08:15:30.250Z');
    const result = addUtcMonthsClamped(base, 6);
    expect(result.toISOString()).toBe('2026-09-10T08:15:30.250Z');
  });

  it('clamps Aug 31 + 1 month to Sep 30', () => {
    const base = new Date('2026-08-31T23:59:59.999Z');
    const result = addUtcMonthsClamped(base, 1);
    expect(result.toISOString()).toBe('2026-09-30T23:59:59.999Z');
  });
});

describe('formatDateAbbrev', () => {
  const instant = new Date(2026, 9, 26, 12, 0, 0, 0);

  it.each(['en-US', 'es', 'fr', 'el-GR', 'ja', 'pt-BR', 'ia'])(
    'formats a short calendar date in %s',
    (locale) => {
      const expected = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(instant);
      expect(formatDateAbbrev(instant, locale)).toBe(expected);
    }
  );

  it('falls back to en-US when the locale tag is invalid', () => {
    const expected = new Intl.DateTimeFormat('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(instant);
    expect(formatDateAbbrev(instant, 'not a locale')).toBe(expected);
  });
});

describe('formatDateTimeAbbrev', () => {
  it('places the local time after the year and omits a zone name', () => {
    const instant = new Date(2026, 9, 26, 23, 16, 0, 0);
    const locale = 'en-US';
    const datePart = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(instant);
    const timePart = new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      hour12: true,
      minute: '2-digit',
    }).format(instant);

    expect(formatDateTimeAbbrev(instant, locale)).toBe(`${datePart} - ${timePart}`);
    expect(formatDateTimeAbbrev(instant, locale)).not.toMatch(/\bat\b/i);
  });
});

describe('formatDateTimeAbbrevOrFallback', () => {
  it('returns fallback for null, undefined, blank, or invalid strings', () => {
    expect(formatDateTimeAbbrevOrFallback(null, 'en-US', '—')).toBe('—');
    expect(formatDateTimeAbbrevOrFallback(undefined, 'en-US', '—')).toBe('—');
    expect(formatDateTimeAbbrevOrFallback('   ', 'en-US', '—')).toBe('—');
    expect(formatDateTimeAbbrevOrFallback('not-a-date', 'en-US', '—')).toBe('—');
  });

  it('delegates to formatDateTimeAbbrev for valid ISO strings', () => {
    const out = formatDateTimeAbbrevOrFallback('2026-01-15T12:00:00.000Z', 'en-US', '—');
    expect(out).not.toBe('—');
    expect(out.length).toBeGreaterThan(0);
  });
});

describe('laterOfDates', () => {
  it('returns b when b is later', () => {
    const a = new Date('2026-01-01T00:00:00.000Z');
    const b = new Date('2026-06-01T00:00:00.000Z');
    expect(laterOfDates(a, b).toISOString()).toBe(b.toISOString());
  });

  it('returns a when a is later', () => {
    const a = new Date('2026-06-01T00:00:00.000Z');
    const b = new Date('2026-01-01T00:00:00.000Z');
    expect(laterOfDates(a, b).toISOString()).toBe(a.toISOString());
  });

  it('returns a on tie (stable for equal instants)', () => {
    const a = new Date('2026-01-01T00:00:00.000Z');
    const b = new Date('2026-01-01T00:00:00.000Z');
    expect(laterOfDates(a, b)).toBe(a);
  });
});

describe('toEpochMsOrNull', () => {
  it('parses an ISO timestamp', () => {
    expect(toEpochMsOrNull('2026-01-01T00:00:00.000Z')).toBe(Date.UTC(2026, 0, 1));
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['empty', ''],
    ['whitespace', '   '],
    ['unparseable', 'not a date'],
  ])('reads %s as an absence rather than NaN', (_label, value) => {
    expect(toEpochMsOrNull(value)).toBeNull();
  });
});

describe('getRelativeTimeParts', () => {
  const nowMs = Date.UTC(2026, 0, 15, 12, 0, 0);
  const agoBy = (ms: number) => new Date(nowMs - ms).toISOString();

  it.each([
    ['seconds under a minute', agoBy(30_000), 'second', -30],
    ['minutes at the one-minute boundary', agoBy(60_000), 'minute', -1],
    ['hours at the one-hour boundary', agoBy(60 * 60_000), 'hour', -1],
    ['days at the one-day boundary', agoBy(24 * 60 * 60_000), 'day', -1],
    ['days for a week-old timestamp', agoBy(7 * 24 * 60 * 60_000), 'day', -7],
  ])('reports %s', (_label, iso, unit, value) => {
    expect(getRelativeTimeParts(iso, nowMs)).toEqual({ unit, value });
  });

  it('signs a future timestamp positively', () => {
    expect(getRelativeTimeParts(new Date(nowMs + 2 * 60 * 60_000).toISOString(), nowMs)).toEqual({
      unit: 'hour',
      value: 2,
    });
  });

  it('returns null for an unparseable date so no caller formats NaN', () => {
    expect(getRelativeTimeParts('not a date', nowMs)).toBeNull();
  });
});

describe('formatRelativeTimeLabel', () => {
  const nowMs = Date.UTC(2026, 0, 15, 12, 0, 0);

  it.each<[number, string, string]>([
    [-2 * 60 * 60_000, 'en-US', '2 hours ago'],
    [-2 * 60 * 60_000, 'fr', 'il y a 2 heures'],
    [-2 * 60 * 60_000, 'el-GR', 'πριν από 2 ώρες'],
    [0, 'en-US', 'now'],
    [-24 * 60 * 60_000, 'en-US', 'yesterday'],
    [5 * 60_000, 'en-US', 'in 5 minutes'],
  ])('formats offset %s in %s as %s', (offsetMs, locale, expected) => {
    const iso = new Date(nowMs + offsetMs).toISOString();
    expect(formatRelativeTimeLabel(iso, locale, nowMs)).toBe(expected);
  });

  it('returns an empty string for an unusable timestamp', () => {
    expect(formatRelativeTimeLabel('not a date', 'en-US', nowMs)).toBe('');
  });
});

describe('fromDatetimeLocalInputValue', () => {
  it('round-trips the local value toDatetimeLocalInputValue writes', () => {
    const original = new Date(2026, 8, 27, 14, 5, 0, 0);
    const parsed = fromDatetimeLocalInputValue(toDatetimeLocalInputValue(original));
    expect(parsed).not.toBeNull();
    if (parsed === null) {
      return;
    }
    expect(parsed.getTime()).toBe(original.getTime());
  });

  it('returns null for an empty or impossible local date-time', () => {
    expect(fromDatetimeLocalInputValue('')).toBeNull();
    expect(fromDatetimeLocalInputValue('not-a-date')).toBeNull();
    expect(fromDatetimeLocalInputValue('2026-02-31T00:00')).toBeNull();
  });
});

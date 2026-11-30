import { FindOperator } from 'typeorm';
import { describe, expect, it } from 'vitest';

import {
  buildCurrentLiveItemTimeVariants,
  buildEndedLiveItemTimeVariants,
  buildPendingLiveItemTimeWhere,
} from './liveItemWhere.js';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const CUTOFF = new Date('2026-06-12T12:00:00.000Z');

describe('buildEndedLiveItemTimeVariants', () => {
  it('returns two OR variants for the ended visibility window', () => {
    expect(buildEndedLiveItemTimeVariants(CUTOFF)).toHaveLength(2);
  });

  it('keeps items whose end_time is at or after the cutoff (first variant)', () => {
    const variants = buildEndedLiveItemTimeVariants(CUTOFF);
    const withEndTime = variants[0];
    expect(withEndTime).toBeDefined();
    if (withEndTime === undefined) {
      return;
    }

    const endTime = withEndTime.end_time;

    expect(endTime).toBeInstanceOf(FindOperator);
    if (endTime instanceof FindOperator) {
      expect(endTime.type).toBe('moreThanOrEqual');
      expect(endTime.value).toBe(CUTOFF);
    }
    expect('start_time' in withEndTime).toBe(false);
  });

  it('falls back to start_time when end_time is null (second variant)', () => {
    const variants = buildEndedLiveItemTimeVariants(CUTOFF);
    const nullEndTime = variants[1];
    expect(nullEndTime).toBeDefined();
    if (nullEndTime === undefined) {
      return;
    }

    const endTime = nullEndTime.end_time;
    const startTime = nullEndTime.start_time;

    expect(endTime).toBeInstanceOf(FindOperator);
    if (endTime instanceof FindOperator) {
      expect(endTime.type).toBe('isNull');
    }

    expect(startTime).toBeInstanceOf(FindOperator);
    if (startTime instanceof FindOperator) {
      expect(startTime.type).toBe('moreThanOrEqual');
      expect(startTime.value).toBe(CUTOFF);
    }
  });

  it('defaults the cutoff to roughly one day before now', () => {
    const before = Date.now() - ONE_DAY_MS;
    const variants = buildEndedLiveItemTimeVariants();
    const withEndTime = variants[0];
    const after = Date.now() - ONE_DAY_MS;
    expect(withEndTime).toBeDefined();
    if (withEndTime === undefined) {
      return;
    }

    const endTime = withEndTime.end_time;
    expect(endTime).toBeInstanceOf(FindOperator);
    if (endTime instanceof FindOperator) {
      const value = endTime.value;
      expect(value).toBeInstanceOf(Date);
      if (value instanceof Date) {
        expect(value.getTime()).toBeGreaterThanOrEqual(before);
        expect(value.getTime()).toBeLessThanOrEqual(after);
      }
    }
  });
});

describe('buildCurrentLiveItemTimeVariants', () => {
  it('keeps a live item with no end, and one whose end is at or after the cutoff', () => {
    const variants = buildCurrentLiveItemTimeVariants(CUTOFF);
    expect(variants).toHaveLength(2);

    const noEnd = variants[0];
    const withEnd = variants[1];
    expect(noEnd).toBeDefined();
    expect(withEnd).toBeDefined();
    if (noEnd === undefined || withEnd === undefined) {
      return;
    }

    const nullEnd = noEnd.end_time;
    expect(nullEnd).toBeInstanceOf(FindOperator);
    if (nullEnd instanceof FindOperator) {
      expect(nullEnd.type).toBe('isNull');
    }

    const endTime = withEnd.end_time;
    expect(endTime).toBeInstanceOf(FindOperator);
    if (endTime instanceof FindOperator) {
      expect(endTime.type).toBe('moreThanOrEqual');
      expect(endTime.value).toBe(CUTOFF);
    }
  });
});

describe('buildPendingLiveItemTimeWhere', () => {
  it('keeps items whose start_time is at or after the cutoff', () => {
    const startTime = buildPendingLiveItemTimeWhere(CUTOFF).start_time;

    expect(startTime).toBeInstanceOf(FindOperator);
    if (startTime instanceof FindOperator) {
      expect(startTime.type).toBe('moreThanOrEqual');
      expect(startTime.value).toBe(CUTOFF);
    }
  });

  it('defaults the cutoff to roughly one day before now', () => {
    const before = Date.now() - ONE_DAY_MS;
    const startTime = buildPendingLiveItemTimeWhere().start_time;
    const after = Date.now() - ONE_DAY_MS;

    expect(startTime).toBeInstanceOf(FindOperator);
    if (startTime instanceof FindOperator) {
      const value = startTime.value;
      expect(value).toBeInstanceOf(Date);
      if (value instanceof Date) {
        expect(value.getTime()).toBeGreaterThanOrEqual(before);
        expect(value.getTime()).toBeLessThanOrEqual(after);
      }
    }
  });
});

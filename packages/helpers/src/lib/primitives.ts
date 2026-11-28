/**
 * Generic parsing and normalization primitives (isomorphic, no env coupling).
 */

import { toNonEmptyTrimmedString } from './guards.js';

export function parseNonEmptyString(value: unknown): string | null {
  return toNonEmptyTrimmedString(value);
}

export function parseFiniteNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  return value;
}

/**
 * Trims and uppercases a token (e.g. currency codes, locale tags used as normalized keys).
 */
export function normalizeUpperCaseToken(value: string): string {
  return value.trim().toUpperCase();
}

import type { Request } from 'express';

import {
  getParam as getParamFromBag,
  getParamRequired as getParamRequiredFromBag,
} from '@podverse/helpers-backend';

const requestParamsRecord = (req: Request): Record<string, unknown> => {
  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(req.params)) {
    params[key] = value;
  }
  return params;
};

/**
 * Safely extracts a route parameter from req.params as a string.
 *
 * Express 5 types params as `string | string[]` to support wildcard routes,
 * but this codebase only uses standard routes that always produce strings.
 * This helper ensures type safety without requiring type assertions.
 *
 * @param req - Express request object
 * @param key - Parameter key name
 * @returns The parameter value as a string, or undefined if not present
 */
export const getParam = (req: Request, key: string): string | undefined => {
  const value = getParamFromBag(requestParamsRecord(req), key);
  return value === null ? undefined : value;
};

/**
 * Safely extracts a route parameter from req.params as a string, throwing if missing.
 *
 * @param req - Express request object
 * @param key - Parameter key name
 * @returns The parameter value as a string
 * @throws Error if parameter is missing
 */
export const getParamRequired = (req: Request, key: string): string =>
  getParamRequiredFromBag(requestParamsRecord(req), key);

export const parseIdParam = (raw: string | string[] | undefined): number | null => {
  if (!raw || Array.isArray(raw)) {
    return null;
  }
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

import type { TFunction } from 'i18next';

/**
 * A translate function helpers can take: a key, and optional interpolation values.
 * i18next's `TFunction` is a set of overloads, so a value of that type is not this function.
 * A dynamic key passes itself as `defaultValue`, which is how `t` accepts a key that is not
 * a catalog literal.
 */
export type BoundTranslate = (key: string, options?: Record<string, unknown>) => string;

export const bindTranslate = (t: TFunction): BoundTranslate => {
  return (key, options) => {
    if (options === undefined) {
      return t(key, key);
    }
    return t(key, { ...options, defaultValue: key });
  };
};

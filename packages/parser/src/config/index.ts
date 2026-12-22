// Re-export config types for app-level use
export * from './types.js';

// Proxy so callers read config from the current context.
import { getParserConfig } from '../context.js';

// Create a proxy object that delegates property access to the context's config
const configTarget: ReturnType<typeof getParserConfig> = Object.create(null);
export const config = new Proxy(configTarget, {
  get(_target, prop) {
    return Reflect.get(getParserConfig(), prop);
  },
});

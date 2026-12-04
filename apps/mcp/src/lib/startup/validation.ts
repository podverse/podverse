import type { AppConfig } from '../../config.js';
import { loadConfig } from '../../config.js';
import { StartupConfigInvalidError } from './exitCodes.js';

/** Reads process.env after the env file load. Throws StartupConfigInvalidError when loadConfig rejects it. */
export function validateStartupRequirements(env: NodeJS.ProcessEnv = process.env): AppConfig {
  try {
    const config = loadConfig(env);
    console.error('Startup validation completed successfully');
    return config;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    const count = message.split('\n').filter((line) => line.length > 0).length;
    const fatal = `FATAL: ${count} environment variable(s) failed validation.`;
    console.error(fatal);
    throw new StartupConfigInvalidError(fatal);
  }
}

/**
 * sysexits EX_CONFIG. Alerting matches on this code to tell a misconfigured process from one
 * that failed at runtime, so nothing else in this process may exit 78.
 */
export const EXIT_CODE_CONFIG_INVALID = 78;

/** A startup config check failed. The process exits with `EXIT_CODE_CONFIG_INVALID`. */
export class StartupConfigInvalidError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'StartupConfigInvalidError';
  }
}

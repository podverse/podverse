// Re-export logger from context
// Apps should use createORMContext() and access loggerService from the returned context
import { getLoggerService } from '@orm/context.js';

// Export a proxy object that delegates to the context's logger service
const loggerTarget: ReturnType<typeof getLoggerService> = Object.create(null);
export const loggerService = new Proxy(loggerTarget, {
  get(_target, prop) {
    const logger = getLoggerService();
    const value = Reflect.get(logger, prop);
    // If it's a function, bind it to the logger instance
    if (typeof value === 'function') {
      return value.bind(logger);
    }
    return value;
  },
});

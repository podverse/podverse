// Proxy so callers read the timer manager from the current context.
import { getTimerManager } from '../context.js';

// Export a proxy object that delegates to the context's timer manager
const timerManagerTarget: ReturnType<typeof getTimerManager> = Object.create(null);
export const timerManager = new Proxy(timerManagerTarget, {
  get(_target, prop) {
    const manager = getTimerManager();
    const value = Reflect.get(manager, prop);
    // If it's a function, bind it to the manager instance
    if (typeof value === 'function') {
      return value.bind(manager);
    }
    return value;
  },
});

// Proxy so callers read the podcast index service from the current context.
import { getPodcastIndexService } from '../context.js';

// Export a proxy object that delegates to the context's podcast index service
const podcastIndexTarget: ReturnType<typeof getPodcastIndexService> = Object.create(null);
export const podcastIndexService = new Proxy(podcastIndexTarget, {
  get(_target, prop) {
    const service = getPodcastIndexService();
    const value = Reflect.get(service, prop);
    // If it's a function, bind it to the service instance
    if (typeof value === 'function') {
      return value.bind(service);
    }
    return value;
  },
});

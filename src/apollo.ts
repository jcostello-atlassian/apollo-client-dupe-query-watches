import { ApolloClient, InMemoryCache, ApolloLink } from '@apollo/client';
import { executableLink } from './executableLink';

const cache = new InMemoryCache({
  typePolicies: {
    Viewer: { keyFields: ['id'] },
    SubscriptionPlan: { keyFields: false },
    Subscriber: { keyFields: ['id'] },
  },
});

const link = ApolloLink.from([
  executableLink,
]);

export const client = new ApolloClient({
  cache,
  link,
});

export function getWatchCount(): number {
  const cacheWithWatches = client.cache as any;
  return cacheWithWatches?.watches?.size ?? 0;
}

type Listener<T> = (value: T) => void;

function makeChannel<T>() {
  const listeners = new Set<Listener<T>>();
  let last: T | null = null;
  return {
    set(value: T) {
      last = value;
      listeners.forEach((l) => l(value));
    },
    subscribe(l: Listener<T>): () => void {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    get() {
      return last;
    },
  };
}


export type WriteTally = { count: number; totalDuration: number };
let writeTally: WriteTally = { count: 0, totalDuration: 0 };
export const writeTallyChannel = makeChannel<WriteTally>();
writeTallyChannel.set(writeTally);

export function resetWriteTally() {
  writeTally = { count: 0, totalDuration: 0 };
  writeTallyChannel.set(writeTally);
}

export function getWriteTally(): WriteTally {
  return writeTally;
}

let patched = false;
export function ensureCacheInstrumented() {
  if (patched) return;
  const cacheAny: any = client.cache as any;

  if (typeof cacheAny.write === 'function') {
    const originalWrite = cacheAny.write.bind(cacheAny);
    cacheAny.write = function (...args: unknown[]) {
      const start = performance.now();
      try {
        return originalWrite(...args);
      } finally {
        const duration = performance.now() - start;
        writeTally = {
          count: writeTally.count + 1,
          totalDuration: writeTally.totalDuration + duration,
        };
        writeTallyChannel.set(writeTally);
        console.log(`[cache.write] ${duration.toFixed(2)}ms`);
      }
    };
  }

  if (typeof cacheAny.broadcastWatches === 'function') {
    const originalBroadcast = cacheAny.broadcastWatches.bind(cacheAny);
    cacheAny.broadcastWatches = function (...args: unknown[]) {
      const start = performance.now();
      const watchCount = cacheAny?.watches?.size ?? 0;
      try {
        return originalBroadcast(...args);
      } finally {
        const duration = performance.now() - start;
        console.log(
          `[broadcastWatches] ${duration.toFixed(2)}ms across ${watchCount} watches`,
        );
      }
    };
  }

  patched = true;
}

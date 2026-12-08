export interface CacheLike {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  getStale(key: string): Promise<unknown>;
  setStale(key: string, value: unknown): Promise<void>;
}

/**
 * In-memory fallback used when the Workers Cache API is unavailable (unit
 * tests, non-Workers runtimes).
 */
export class MemoryCache implements CacheLike {
  private entries = new Map<string, { value: unknown; expiresAt: number }>();
  private staleEntries = new Map<string, unknown>();

  async get(key: string): Promise<unknown> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.entries.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (ttlSeconds <= 0) return;
    this.entries.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async getStale(key: string): Promise<unknown> {
    return this.staleEntries.has(key) ? this.staleEntries.get(key) : null;
  }

  async setStale(key: string, value: unknown): Promise<void> {
    this.staleEntries.set(key, value);
  }
}

/**
 * Shared, cross-isolate cache backed by the Workers Cache API. Values are
 * stored as JSON responses so the platform applies its own eviction.
 */
class CloudflareCache implements CacheLike {
  private get defaultCache(): Cache {
    return (caches as unknown as { default: Cache }).default;
  }

  async get(key: string): Promise<unknown> {
    const response = await this.defaultCache.match(key);
    if (!response) return null;
    return response.json();
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    const response = new Response(JSON.stringify(value), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": `s-maxage=${ttlSeconds}`,
      },
    });
    await this.defaultCache.put(key, response);
  }

  async getStale(key: string): Promise<unknown> {
    const response = await this.defaultCache.match(`${key}:stale`);
    if (!response) return null;
    return response.json();
  }

  async setStale(key: string, value: unknown): Promise<void> {
    const response = new Response(JSON.stringify(value), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "s-maxage=86400",
      },
    });
    await this.defaultCache.put(`${key}:stale`, response);
  }
}

export async function createCache(): Promise<CacheLike> {
  try {
    if (
      typeof caches !== "undefined" &&
      (caches as unknown as { default?: Cache }).default
    ) {
      return new CloudflareCache();
    }
  } catch {
    // Fall through to the in-memory cache.
  }
  return new MemoryCache();
}

import { createCache, type CacheLike } from "./cache";
import {
  buildPopularUrl,
  buildUpstreamUrl,
  extractUpstreamError,
  mapPopularItems,
  mapSearchItems,
} from "./youtube";

export interface Env {
  YOUTUBE_API_KEY?: string;
  YOUTUBE_CACHE_TTL_SECONDS?: number;
  SEARCH_MAX_RESULTS?: number;
}

export interface Deps {
  fetchImpl?: typeof fetch;
  cache?: CacheLike;
}

const DEFAULT_TTL_SECONDS = 300;
const DEFAULT_MAX_RESULTS = 24;
const MAX_RESULTS_CAP = 50;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
};

export async function handleRequest(
  request: Request,
  env: Env,
  deps: Deps = {},
): Promise<Response> {
  const url = new URL(request.url);
  const cache = deps.cache ?? (await createCache());
  const fetchImpl = deps.fetchImpl ?? fetch;

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  if (request.method !== "GET") {
    return json(
      {
        error: {
          code: "METHOD_NOT_ALLOWED",
          message: "Only GET is supported.",
        },
      },
      405,
    );
  }

  if (url.pathname === "/api/health") {
    return json({ ok: true, service: "riverneil-api" });
  }

  if (url.pathname === "/api/search") {
    const query = url.searchParams.get("q")?.trim() ?? "";
    if (!query) {
      return json(
        {
          error: {
            code: "MISSING_QUERY",
            message: 'Missing required "q" parameter.',
          },
        },
        400,
      );
    }
    if (query.length > 255) {
      return json(
        {
          error: {
            code: "QUERY_TOO_LONG",
            message: "Query must be 255 characters or fewer.",
          },
        },
        400,
      );
    }
    const maxResults = clampMaxResults(
      url.searchParams.get("maxResults"),
      env.SEARCH_MAX_RESULTS,
    );
    return handleSearch(query, maxResults, env, fetchImpl, cache);
  }

  if (url.pathname === "/api/discover") {
    const maxResults = clampMaxResults(
      url.searchParams.get("maxResults"),
      env.SEARCH_MAX_RESULTS,
    );
    return handleDiscover(maxResults, env, fetchImpl, cache);
  }

  return json(
    { error: { code: "NOT_FOUND", message: "Route not found." } },
    404,
  );
}

async function handleSearch(
  query: string,
  maxResults: number,
  env: Env,
  fetchImpl: typeof fetch,
  cache: CacheLike,
): Promise<Response> {
  const apiKey = env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return json(
      {
        error: {
          code: "CONFIG",
          message: "Server is missing YOUTUBE_API_KEY.",
        },
      },
      500,
    );
  }

  const ttlSeconds = env.YOUTUBE_CACHE_TTL_SECONDS ?? DEFAULT_TTL_SECONDS;
  const upstreamUrl = buildUpstreamUrl(query, maxResults, apiKey);
  const cacheKey = upstreamUrl.toString();

  const cached = await cache.get(cacheKey);
  if (cached !== null) {
    return json(cached, 200, { "cf-cache-status": "HIT" });
  }

  const upstream = await fetchImpl(upstreamUrl);
  if (!upstream.ok) {
    let errorMessage = `YouTube API error (${upstream.status})`;
    try {
      errorMessage = extractUpstreamError(
        await upstream.json(),
        upstream.status,
      );
    } catch {
      // Non-JSON upstream error; keep the generic message.
    }
    return json(
      {
        error: {
          code: "UPSTREAM_ERROR",
          status: upstream.status,
          message: errorMessage,
        },
      },
      502,
    );
  }

  const items = mapSearchItems(await upstream.json());
  await cache.set(cacheKey, { items }, ttlSeconds);
  return json({ items });
}

async function handleDiscover(
  maxResults: number,
  env: Env,
  fetchImpl: typeof fetch,
  cache: CacheLike,
): Promise<Response> {
  const apiKey = env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return json(
      {
        error: {
          code: "CONFIG",
          message: "Server is missing YOUTUBE_API_KEY.",
        },
      },
      500,
    );
  }

  const ttlSeconds = env.YOUTUBE_CACHE_TTL_SECONDS ?? DEFAULT_TTL_SECONDS;
  const upstreamUrl = buildPopularUrl(maxResults, apiKey);
  const cacheKey = upstreamUrl.toString();

  const cached = await cache.get(cacheKey);
  if (cached !== null) {
    return json(cached, 200, { "cf-cache-status": "HIT" });
  }

  const upstream = await fetchImpl(upstreamUrl);
  if (!upstream.ok) {
    let errorMessage = `YouTube API error (${upstream.status})`;
    try {
      errorMessage = extractUpstreamError(
        await upstream.json(),
        upstream.status,
      );
    } catch {
      // Non-JSON upstream error; keep the generic message.
    }
    return json(
      {
        error: {
          code: "UPSTREAM_ERROR",
          status: upstream.status,
          message: errorMessage,
        },
      },
      502,
    );
  }

  const items = mapPopularItems(await upstream.json());
  await cache.set(cacheKey, { items }, ttlSeconds);
  return json({ items });
}

function clampMaxResults(raw: string | null, envDefault?: number): number {
  const fallback = envDefault ?? DEFAULT_MAX_RESULTS;
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, MAX_RESULTS_CAP);
}

function json(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

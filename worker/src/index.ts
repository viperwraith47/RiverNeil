import { createCache, type CacheLike } from "./cache";
import {
  buildChannelInfoUrl,
  buildChannelVideosUrl,
  buildPopularUrl,
  buildRelatedUrl,
  buildUpstreamUrl,
  extractUpstreamError,
  mapChannelItems,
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
const BROWSE_TTL_SECONDS = 600;
const DEFAULT_MAX_RESULTS = 24;
const MAX_RESULTS_CAP = 50;
const SUGGEST_MAX_RESULTS = 5;

const BROWSE_QUERIES: Record<string, string> = {
  chill: "chill lofi music mix",
  focus: "focus deep work music",
  workout: "workout high energy music",
  party: "party dance hits",
  study: "study music playlist",
  sleep: "sleep calming ambient music",
  nostalgia: "2000s throwback hits",
  trending: "trending music videos",
};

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
    const invalid = validateQuery(query);
    if (invalid) return invalid;
    const maxResults = clampMaxResults(
      url.searchParams.get("maxResults"),
      env.SEARCH_MAX_RESULTS,
    );
    const upstreamUrl = buildUpstreamUrl(query, maxResults);
    return handleCachedEndpoint(
      upstreamUrl,
      (data) => ({ items: mapSearchItems(data) }),
      env,
      fetchImpl,
      cache,
    );
  }

  if (url.pathname === "/api/discover") {
    const maxResults = clampMaxResults(
      url.searchParams.get("maxResults"),
      env.SEARCH_MAX_RESULTS,
    );
    const upstreamUrl = buildPopularUrl(maxResults);
    return handleCachedEndpoint(
      upstreamUrl,
      (data) => ({ items: mapPopularItems(data) }),
      env,
      fetchImpl,
      cache,
    );
  }

  if (url.pathname === "/api/suggest") {
    const query = url.searchParams.get("q")?.trim() ?? "";
    const invalid = validateQuery(query);
    if (invalid) return invalid;
    return handleSuggest(query, env, fetchImpl, cache);
  }

  if (url.pathname === "/api/browse") {
    const category = url.searchParams.get("category")?.trim() ?? "";
    if (!category || !BROWSE_QUERIES[category]) {
      return json(
        {
          error: {
            code: "UNKNOWN_CATEGORY",
            message: `Unknown category "${category}".`,
          },
        },
        400,
      );
    }
    const maxResults = clampMaxResults(
      url.searchParams.get("maxResults"),
      env.SEARCH_MAX_RESULTS,
    );
    const upstreamUrl = buildUpstreamUrl(BROWSE_QUERIES[category], maxResults);
    return handleCachedEndpoint(
      upstreamUrl,
      (data) => ({ category, items: mapSearchItems(data) }),
      env,
      fetchImpl,
      cache,
      BROWSE_TTL_SECONDS,
    );
  }

  if (url.pathname === "/api/channel") {
    const channelId = url.searchParams.get("channelId")?.trim() ?? "";
    if (!channelId) {
      return json(
        {
          error: {
            code: "MISSING_CHANNEL_ID",
            message: 'Missing required "channelId" parameter.',
          },
        },
        400,
      );
    }
    const maxResults = clampMaxResults(
      url.searchParams.get("maxResults"),
      env.SEARCH_MAX_RESULTS,
    );
    return handleChannel(channelId, maxResults, env, fetchImpl, cache);
  }

  if (url.pathname === "/api/related") {
    const videoId = url.searchParams.get("videoId")?.trim() ?? "";
    if (!videoId) {
      return json(
        {
          error: {
            code: "MISSING_VIDEO_ID",
            message: 'Missing required "videoId" parameter.',
          },
        },
        400,
      );
    }
    const fallbackQuery = url.searchParams.get("q")?.trim() ?? "";
    const maxResults = clampMaxResults(
      url.searchParams.get("maxResults"),
      env.SEARCH_MAX_RESULTS,
    );
    const upstreamUrl = buildRelatedUrl(videoId, maxResults);
    const relatedResponse = await handleCachedEndpoint(
      upstreamUrl,
      (data) => ({ items: mapSearchItems(data) }),
      env,
      fetchImpl,
      cache,
    );
    if (!relatedResponse.ok && fallbackQuery) {
      const fallbackUrl = buildUpstreamUrl(fallbackQuery, maxResults);
      return handleCachedEndpoint(
        fallbackUrl,
        (data) => ({ items: mapSearchItems(data) }),
        env,
        fetchImpl,
        cache,
      );
    }
    return relatedResponse;
  }

  return json(
    { error: { code: "NOT_FOUND", message: "Route not found." } },
    404,
  );
}

function validateQuery(query: string): Response | null {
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
  return null;
}

type UpstreamResult =
  | { status: "ok"; data: unknown; fromCache: boolean }
  | { status: "config" }
  | { status: "upstream"; response: Response };

async function fetchUpstreamJson(
  upstreamUrl: URL,
  env: Env,
  fetchImpl: typeof fetch,
  cache: CacheLike,
  ttlOverride?: number,
): Promise<UpstreamResult> {
  const apiKey = env.YOUTUBE_API_KEY;
  if (!apiKey) return { status: "config" };

  const ttlSeconds =
    ttlOverride ?? env.YOUTUBE_CACHE_TTL_SECONDS ?? DEFAULT_TTL_SECONDS;
  const cacheKey = upstreamUrl.toString();

  const cached = await cache.get(cacheKey);
  if (cached !== null) {
    return { status: "ok", data: cached, fromCache: true };
  }

  const upstream = await fetchImpl(upstreamUrl, {
    headers: { "X-goog-api-key": apiKey },
  });
  if (!upstream.ok) {
    return { status: "upstream", response: upstream };
  }
  const data = await upstream.json();
  await cache.set(cacheKey, data, ttlSeconds);
  return { status: "ok", data, fromCache: false };
}

async function handleCachedEndpoint(
  upstreamUrl: URL,
  transform: (data: unknown) => unknown,
  env: Env,
  fetchImpl: typeof fetch,
  cache: CacheLike,
  ttlOverride?: number,
): Promise<Response> {
  const result = await fetchUpstreamJson(
    upstreamUrl,
    env,
    fetchImpl,
    cache,
    ttlOverride,
  );
  if (result.status === "config") return configError();
  if (result.status === "upstream") return upstreamError(result.response);
  return json(
    transform(result.data),
    200,
    result.fromCache ? { "cf-cache-status": "HIT" } : {},
  );
}

async function handleSuggest(
  query: string,
  env: Env,
  fetchImpl: typeof fetch,
  cache: CacheLike,
): Promise<Response> {
  const videoUrl = buildUpstreamUrl(query, SUGGEST_MAX_RESULTS);
  const channelUrl = buildUpstreamUrl(
    query,
    SUGGEST_MAX_RESULTS,
    undefined,
    "channel",
  );
  const [videoResult, channelResult] = await Promise.all([
    fetchUpstreamJson(videoUrl, env, fetchImpl, cache),
    fetchUpstreamJson(channelUrl, env, fetchImpl, cache),
  ]);
  for (const result of [videoResult, channelResult]) {
    if (result.status === "config") return configError();
    if (result.status === "upstream") return upstreamError(result.response);
  }
  return json({
    videos: mapSearchItems(videoResult.data),
    channels: mapChannelItems(channelResult.data),
  });
}

async function handleChannel(
  channelId: string,
  maxResults: number,
  env: Env,
  fetchImpl: typeof fetch,
  cache: CacheLike,
): Promise<Response> {
  const infoUrl = buildChannelInfoUrl(channelId);
  const videosUrl = buildChannelVideosUrl(channelId, maxResults);
  const [infoResult, videosResult] = await Promise.all([
    fetchUpstreamJson(infoUrl, env, fetchImpl, cache),
    fetchUpstreamJson(videosUrl, env, fetchImpl, cache),
  ]);
  for (const result of [infoResult, videosResult]) {
    if (result.status === "config") return configError();
    if (result.status === "upstream") return upstreamError(result.response);
  }
  const channel = mapChannelItems(infoResult.data)[0];
  if (!channel) {
    return json(
      {
        error: {
          code: "CHANNEL_NOT_FOUND",
          message: `Channel "${channelId}" was not found.`,
        },
      },
      404,
    );
  }
  return json({ channel, items: mapSearchItems(videosResult.data) });
}

function configError(): Response {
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

async function upstreamError(response: Response): Promise<Response> {
  let errorMessage = `YouTube API error (${response.status})`;
  try {
    errorMessage = extractUpstreamError(await response.json(), response.status);
  } catch {
    // Non-JSON upstream error; keep the generic message.
  }
  return json(
    {
      error: {
        code: "UPSTREAM_ERROR",
        status: response.status,
        message: errorMessage,
      },
    },
    502,
  );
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

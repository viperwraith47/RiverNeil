import { createCache, type CacheLike } from "./cache";
import {
  buildChannelInfoUrl,
  buildChannelVideosUrl,
  buildPopularUrl,
  buildRelatedUrl,
  buildUpstreamUrl,
  buildVideosByIdUrl,
  extractUpstreamError,
  mapChannelItems,
  mapPopularItems,
  mapSearchItems,
  parseIsoDuration,
  type YouTubeChannelResponse,
  type YouTubeSearchResponse,
  type YouTubeVideoResponse,
  type Video,
} from "./youtube";

export interface Env {
  YOUTUBE_API_KEY?: string;
  YOUTUBE_CACHE_TTL_SECONDS?: number;
  SEARCH_MAX_RESULTS?: number;
  RATE_LIMIT_MAX_PER_MIN?: number;
  ALLOWED_ORIGINS?: string;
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
const MIN_QUERY_LENGTH = 2;
const RATE_LIMIT_WINDOW_MS = 60_000;

let activeCors = "*";

const requestLog = new Map<string, number[]>();

function resolveCorsOrigin(request: Request, env: Env): void {
  const allowed = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (allowed.length === 0) {
    activeCors = "*";
    return;
  }
  const origin = request.headers.get("Origin");
  if (origin && allowed.includes(origin)) {
    activeCors = origin;
    return;
  }
  activeCors = "";
}

function isRateLimited(request: Request, env: Env): boolean {
  const maxRequests = env.RATE_LIMIT_MAX_PER_MIN;
  if (!maxRequests || maxRequests <= 0) return false;
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const now = Date.now();
  const recent = (requestLog.get(ip) ?? []).filter(
    (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS,
  );
  if (recent.length >= maxRequests) {
    requestLog.set(ip, recent);
    return true;
  }
  recent.push(now);
  requestLog.set(ip, recent);
  return false;
}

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
  resolveCorsOrigin(request, env);

  if (isRateLimited(request, env)) {
    return json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Slow down and try again.",
        },
      },
      429,
    );
  }

  if (request.method === "OPTIONS") {
    const headers: Record<string, string> = {
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    };
    if (activeCors) headers["Access-Control-Allow-Origin"] = activeCors;
    return new Response(null, {
      status: 204,
      headers,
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
      async (data) => ({
        items: await enrichDurations(
          mapSearchItems(data as YouTubeSearchResponse),
          env,
          fetchImpl,
          cache,
        ),
      }),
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
      (data) => ({ items: mapPopularItems(data as YouTubeVideoResponse) }),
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
      async (data) => ({
        category,
        items: await enrichDurations(
          mapSearchItems(data as YouTubeSearchResponse),
          env,
          fetchImpl,
          cache,
        ),
      }),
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
      async (data) => ({
        items: await enrichDurations(
          mapSearchItems(data as YouTubeSearchResponse),
          env,
          fetchImpl,
          cache,
        ),
      }),
      env,
      fetchImpl,
      cache,
    );
    if (!relatedResponse.ok && fallbackQuery) {
      const fallbackUrl = buildUpstreamUrl(fallbackQuery, maxResults);
      return handleCachedEndpoint(
        fallbackUrl,
        async (data) => ({
          items: await enrichDurations(
            mapSearchItems(data as YouTubeSearchResponse),
            env,
            fetchImpl,
            cache,
          ),
        }),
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
  if (query.length < MIN_QUERY_LENGTH) {
    return json(
      {
        error: {
          code: "QUERY_TOO_SHORT",
          message: `Query must be at least ${MIN_QUERY_LENGTH} characters.`,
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
  await cache.setStale(cacheKey, data);
  return { status: "ok", data, fromCache: false };
}

async function handleCachedEndpoint(
  upstreamUrl: URL,
  transform: (data: unknown) => unknown | Promise<unknown>,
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
  if (result.status === "upstream") {
    const stale = await cache.getStale(upstreamUrl.toString());
    if (stale !== null) {
      return json(await transform(stale), 200, {
        "X-Cache": "STALE",
        Warning: "110 - Response is stale",
      });
    }
    return upstreamError(result.response);
  }
  return json(
    await transform(result.data),
    200,
    result.fromCache ? { "cf-cache-status": "HIT" } : {},
  );
}

async function enrichDurations(
  items: Video[],
  env: Env,
  fetchImpl: typeof fetch,
  cache: CacheLike,
): Promise<Video[]> {
  const ids = items.map((item) => item.id).filter(Boolean);
  if (ids.length === 0) return items;
  const result = await fetchUpstreamJson(
    buildVideosByIdUrl(ids),
    env,
    fetchImpl,
    cache,
  );
  if (result.status !== "ok") return items;
  const durationById = new Map<string, number>();
  for (const item of (result.data as YouTubeVideoResponse).items ?? []) {
    const duration = parseIsoDuration(item.contentDetails?.duration);
    if (item.id && duration !== undefined) durationById.set(item.id, duration);
  }
  return items.map((item) => {
    const duration = durationById.get(item.id);
    return duration === undefined ? item : { ...item, duration };
  });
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
  if (videoResult.status === "config" || channelResult.status === "config") {
    return configError();
  }
  if (videoResult.status === "upstream")
    return upstreamError(videoResult.response);
  if (channelResult.status === "upstream") {
    return upstreamError(channelResult.response);
  }
  return json({
    videos: mapSearchItems(videoResult.data as YouTubeSearchResponse),
    channels: mapChannelItems(channelResult.data as YouTubeChannelResponse),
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
  if (infoResult.status === "config" || videosResult.status === "config") {
    return configError();
  }
  if (infoResult.status === "upstream")
    return upstreamError(infoResult.response);
  if (videosResult.status === "upstream") {
    return upstreamError(videosResult.response);
  }
  const channel = mapChannelItems(infoResult.data as YouTubeChannelResponse)[0];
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
  return json({
    channel,
    items: await enrichDurations(
      mapSearchItems(videosResult.data as YouTubeSearchResponse),
      env,
      fetchImpl,
      cache,
    ),
  });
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
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  };
  if (activeCors) headers["Access-Control-Allow-Origin"] = activeCors;
  return new Response(JSON.stringify(body), {
    status,
    headers,
  });
}

// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { MemoryCache } from "./cache";
import { handleRequest } from "./index";
import { parseIsoDuration } from "./youtube";

const ENV = {
  YOUTUBE_API_KEY: "test-key",
  YOUTUBE_CACHE_TTL_SECONDS: 300,
  SEARCH_MAX_RESULTS: 24,
};

const UPSTREAM_ITEM = {
  id: { videoId: "abc123" },
  snippet: {
    title: "Lo-fi Beats",
    channelTitle: "Lofi Girl",
    channelId: "UCexample",
    thumbnails: {
      medium: { url: "https://i.ytimg.com/vi/abc123/mqdefault.jpg" },
    },
  },
};

const UPSTREAM_POPULAR_ITEM = {
  id: "trend1",
  snippet: {
    title: "Trending Track",
    channelTitle: "Trending Artist",
    channelId: "UCtrending",
    thumbnails: {
      medium: { url: "https://i.ytimg.com/vi/trend1/mqdefault.jpg" },
    },
  },
  contentDetails: { duration: "PT3M45S" },
};

function upstreamResponse(
  items: unknown[] = [UPSTREAM_ITEM],
  status = 200,
): Response {
  return new Response(JSON.stringify({ items }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function popularResponse(items: unknown[] = [UPSTREAM_POPULAR_ITEM]): Response {
  return new Response(JSON.stringify({ items }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFetchMock(response: Response | (() => Response)) {
  const mock = vi.fn(async (_input: RequestInfo | URL) =>
    typeof response === "function" ? response() : response.clone(),
  );
  return mock;
}

async function searchRequest(query = "lofi", extra = "") {
  return new Request(
    `https://riverneil.pages.dev/api/search?q=${query}${extra}`,
  );
}

async function discoverRequest(extra = "") {
  return new Request(`https://riverneil.pages.dev/api/discover${extra}`);
}

describe("worker /api/discover", () => {
  it("maps popular items to the frontend Video shape with durations", async () => {
    const fetchImpl = makeFetchMock(popularResponse());
    const response = await handleRequest(await discoverRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      items: [
        {
          id: "trend1",
          title: "Trending Track",
          channel: "Trending Artist",
          thumbnail: "https://i.ytimg.com/vi/trend1/mqdefault.jpg",
          duration: 225,
          channelId: "UCtrending",
        },
      ],
    });
    expect(fetchImpl.mock.calls[0][0].toString()).toContain(
      "youtube/v3/videos",
    );
    expect(fetchImpl.mock.calls[0][0].toString()).toContain(
      "chart=mostPopular",
    );
  });

  it("filters out items without a video id", async () => {
    const fetchImpl = makeFetchMock(
      popularResponse([
        UPSTREAM_POPULAR_ITEM,
        { id: "", snippet: { title: "No id" } },
      ]),
    );
    const response = await handleRequest(await discoverRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });

    const body = (await response.json()) as { items: unknown[] };
    expect(body.items).toHaveLength(1);
  });

  it("clamps maxResults and serves repeated requests from cache", async () => {
    const fetchImpl = makeFetchMock(popularResponse());
    const cache = new MemoryCache();

    const first = await handleRequest(
      await discoverRequest("?maxResults=999"),
      ENV,
      { fetchImpl, cache },
    );
    expect(first.headers.get("cf-cache-status")).toBeNull();
    const upstreamUrl = fetchImpl.mock.calls[0][0].toString();
    expect(upstreamUrl).toContain("maxResults=50");

    const second = await handleRequest(
      await discoverRequest("?maxResults=999"),
      ENV,
      { fetchImpl, cache },
    );
    expect(second.headers.get("cf-cache-status")).toBe("HIT");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("returns a config error when the API key is missing", async () => {
    const response = await handleRequest(
      await discoverRequest(),
      {},
      {
        fetchImpl: makeFetchMock(popularResponse()),
        cache: new MemoryCache(),
      },
    );

    expect(response.status).toBe(500);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("CONFIG");
  });
});

describe("parseIsoDuration", () => {
  it("parses hours, minutes, and seconds", () => {
    expect(parseIsoDuration("PT1H2M3S")).toBe(3723);
    expect(parseIsoDuration("PT3M45S")).toBe(225);
    expect(parseIsoDuration("PT45S")).toBe(45);
  });

  it("returns undefined for missing or malformed durations", () => {
    expect(parseIsoDuration()).toBeUndefined();
    expect(parseIsoDuration("P1D")).toBeUndefined();
    expect(parseIsoDuration("PT3M45")).toBeUndefined();
  });
});

describe("worker /api/search", () => {
  it("maps upstream items to the frontend Video shape", async () => {
    const fetchImpl = makeFetchMock(upstreamResponse());
    const response = await handleRequest(await searchRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      items: [
        {
          id: "abc123",
          title: "Lo-fi Beats",
          channel: "Lofi Girl",
          thumbnail: "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
          channelId: "UCexample",
        },
      ],
    });
  });

  it("filters out items without a video id", async () => {
    const fetchImpl = makeFetchMock(
      upstreamResponse([
        UPSTREAM_ITEM,
        { id: {}, snippet: { title: "No id" } },
      ]),
    );
    const response = await handleRequest(await searchRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });

    const body = (await response.json()) as { items: unknown[] };
    expect(body.items).toHaveLength(1);
  });

  it("returns 400 when q is missing or too long", async () => {
    const cache = new MemoryCache();
    const missing = await handleRequest(
      new Request("https://riverneil.pages.dev/api/search"),
      ENV,
      { fetchImpl: makeFetchMock(upstreamResponse()), cache },
    );
    expect(missing.status).toBe(400);

    const long = await handleRequest(
      new Request(
        `https://riverneil.pages.dev/api/search?q=${"a".repeat(256)}`,
      ),
      ENV,
      { fetchImpl: makeFetchMock(upstreamResponse()), cache },
    );
    expect(long.status).toBe(400);
  });

  it("returns 400 when q is too short", async () => {
    const response = await handleRequest(
      new Request("https://riverneil.pages.dev/api/search?q=a"),
      ENV,
      {
        fetchImpl: makeFetchMock(upstreamResponse()),
        cache: new MemoryCache(),
      },
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("QUERY_TOO_SHORT");
  });

  it("returns a config error when the API key is missing", async () => {
    const response = await handleRequest(
      await searchRequest(),
      {},
      {
        fetchImpl: makeFetchMock(upstreamResponse()),
        cache: new MemoryCache(),
      },
    );

    expect(response.status).toBe(500);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("CONFIG");
  });

  it("relays upstream error messages and never caches failures", async () => {
    const fetchImpl = makeFetchMock(
      () =>
        new Response(
          JSON.stringify({
            error: {
              code: 403,
              message: "The request cannot be completed",
              errors: [{ reason: "quotaExceeded" }],
            },
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        ),
    );
    const cache = new MemoryCache();

    const first = await handleRequest(await searchRequest(), ENV, {
      fetchImpl,
      cache,
    });
    expect(first.status).toBe(502);
    const body = (await first.json()) as { error: { message: string } };
    expect(body.error.message).toContain("quotaExceeded");

    const second = await handleRequest(await searchRequest(), ENV, {
      fetchImpl,
      cache,
    });
    expect(second.status).toBe(502);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("serves repeated identical searches from cache", async () => {
    const fetchImpl = makeFetchMock(upstreamResponse());
    const cache = new MemoryCache();

    const first = await handleRequest(await searchRequest(), ENV, {
      fetchImpl,
      cache,
    });
    expect(first.headers.get("cf-cache-status")).toBeNull();

    const second = await handleRequest(await searchRequest(), ENV, {
      fetchImpl,
      cache,
    });
    expect(second.headers.get("cf-cache-status")).toBe("HIT");
    // First request: search + duration enrichment; second: cache hit.
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("expires cached entries after the TTL", async () => {
    const fetchImpl = makeFetchMock(() => upstreamResponse());
    const cache = new MemoryCache();
    const env = { ...ENV, YOUTUBE_CACHE_TTL_SECONDS: 0 };

    await handleRequest(await searchRequest("expire"), env, {
      fetchImpl,
      cache,
    });
    await handleRequest(await searchRequest("expire"), env, {
      fetchImpl,
      cache,
    });
    // Two requests, each hitting upstream for search + enrichment (TTL 0).
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });

  it("hydrates durations via a batched videos call", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("youtube/v3/videos")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: "abc123",
                snippet: {
                  title: "Lo-fi Beats",
                  channelTitle: "Lofi Girl",
                  thumbnails: {
                    medium: {
                      url: "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
                    },
                  },
                },
                contentDetails: { duration: "PT3M45S" },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return upstreamResponse();
    });

    const response = await handleRequest(await searchRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });
    const body = (await response.json()) as {
      items: Array<{ id: string; duration?: number }>;
    };
    expect(body.items[0]).toMatchObject({ id: "abc123", duration: 225 });
  });

  it("serves stale cached data when upstream fails", async () => {
    const env = { ...ENV, YOUTUBE_CACHE_TTL_SECONDS: 0 };
    const cache = new MemoryCache();
    const ok = await handleRequest(await searchRequest("song"), env, {
      fetchImpl: makeFetchMock(upstreamResponse()),
      cache,
    });
    expect(ok.status).toBe(200);

    const failing = makeFetchMock(
      () =>
        new Response(
          JSON.stringify({
            error: {
              code: 403,
              message: "quotaExceeded",
              errors: [{ reason: "quotaExceeded" }],
            },
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        ),
    );
    const stale = await handleRequest(await searchRequest("song"), env, {
      fetchImpl: failing,
      cache,
    });
    expect(stale.status).toBe(200);
    expect(stale.headers.get("X-Cache")).toBe("STALE");
    const body = (await stale.json()) as { items: Array<{ id: string }> };
    expect(body.items[0].id).toBe("abc123");
  });

  it("rate limits per IP when configured", async () => {
    const env = { ...ENV, RATE_LIMIT_MAX_PER_MIN: 2 };
    const cache = new MemoryCache();
    const first = await handleRequest(await searchRequest("rate"), env, {
      fetchImpl: makeFetchMock(upstreamResponse()),
      cache,
    });
    expect(first.status).toBe(200);
    const second = await handleRequest(await searchRequest("rate"), env, {
      fetchImpl: makeFetchMock(upstreamResponse()),
      cache: new MemoryCache(),
    });
    expect(second.status).toBe(200);
    const third = await handleRequest(await searchRequest("rate"), env, {
      fetchImpl: makeFetchMock(upstreamResponse()),
      cache: new MemoryCache(),
    });
    expect(third.status).toBe(429);
  });

  it("restricts CORS to allowed origins when configured", async () => {
    const env = { ...ENV, ALLOWED_ORIGINS: "https://app.example.com" };
    const matching = await handleRequest(
      new Request("https://riverneil.pages.dev/api/search?q=lofi", {
        headers: { Origin: "https://app.example.com" },
      }),
      env,
      {
        fetchImpl: makeFetchMock(upstreamResponse()),
        cache: new MemoryCache(),
      },
    );
    expect(matching.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://app.example.com",
    );

    const blocked = await handleRequest(
      new Request("https://riverneil.pages.dev/api/search?q=lofi", {
        headers: { Origin: "https://evil.example.com" },
      }),
      env,
      {
        fetchImpl: makeFetchMock(upstreamResponse()),
        cache: new MemoryCache(),
      },
    );
    expect(blocked.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("clamps maxResults to the allowed range", async () => {
    const fetchImpl = makeFetchMock(upstreamResponse());
    await handleRequest(await searchRequest("clamp", "&maxResults=999"), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });

    const upstreamUrl = fetchImpl.mock.calls[0][0].toString();
    expect(upstreamUrl).toContain("maxResults=50");
  });
});

describe("worker routing", () => {
  it("responds to health checks", async () => {
    const response = await handleRequest(
      new Request("https://riverneil.pages.dev/api/health"),
      ENV,
      {
        fetchImpl: makeFetchMock(upstreamResponse()),
        cache: new MemoryCache(),
      },
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      service: "riverneil-api",
    });
  });

  it("returns 404 for unknown routes and 405 for non-GET methods", async () => {
    const cache = new MemoryCache();
    const notFound = await handleRequest(
      new Request("https://riverneil.pages.dev/nope"),
      ENV,
      { fetchImpl: makeFetchMock(upstreamResponse()), cache },
    );
    expect(notFound.status).toBe(404);

    const methodNotAllowed = await handleRequest(
      new Request("https://riverneil.pages.dev/api/search", { method: "POST" }),
      ENV,
      { fetchImpl: makeFetchMock(upstreamResponse()), cache },
    );
    expect(methodNotAllowed.status).toBe(405);
  });

  it("answers CORS preflight", async () => {
    const response = await handleRequest(
      new Request("https://riverneil.pages.dev/api/search", {
        method: "OPTIONS",
      }),
      ENV,
      {
        fetchImpl: makeFetchMock(upstreamResponse()),
        cache: new MemoryCache(),
      },
    );
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});

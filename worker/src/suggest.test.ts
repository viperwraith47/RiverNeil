// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { MemoryCache } from "./cache";
import { handleRequest } from "./index";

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
    thumbnails: {
      medium: { url: "https://i.ytimg.com/vi/abc123/mqdefault.jpg" },
    },
  },
};

const UPSTREAM_CHANNEL_ITEM = {
  id: { channelId: "UCexample" },
  snippet: {
    title: "Lofi Girl",
    description: "Beats to relax and study to.",
    thumbnails: {
      medium: { url: "https://i.ytimg.com/vi/channel/mqdefault.jpg" },
    },
  },
};

function searchResponse(items: unknown[] = [UPSTREAM_ITEM]): Response {
  return new Response(JSON.stringify({ items }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function channelResponse(items: unknown[] = [UPSTREAM_CHANNEL_ITEM]): Response {
  return new Response(JSON.stringify({ items }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function makeSuggestFetchMock() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.includes("type=channel")) return channelResponse();
    return searchResponse();
  });
}

function makeSearchFetchMock() {
  return vi.fn(async (_input: RequestInfo | URL) => searchResponse());
}

function suggestRequest(query = "lofi") {
  return new Request(`https://riverneil.pages.dev/api/suggest?q=${query}`);
}

describe("worker /api/suggest", () => {
  it("returns videos and channels for a query", async () => {
    const fetchImpl = makeSuggestFetchMock();
    const response = await handleRequest(await suggestRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      videos: [
        {
          id: "abc123",
          title: "Lo-fi Beats",
          channel: "Lofi Girl",
          thumbnail: "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
        },
      ],
      channels: [
        {
          id: "UCexample",
          title: "Lofi Girl",
          thumbnail: "https://i.ytimg.com/vi/channel/mqdefault.jpg",
          description: "Beats to relax and study to.",
        },
      ],
    });
  });

  it("returns 400 when q is missing or too long", async () => {
    const cache = new MemoryCache();
    const missing = await handleRequest(
      new Request("https://riverneil.pages.dev/api/suggest"),
      ENV,
      { fetchImpl: makeSuggestFetchMock(), cache },
    );
    expect(missing.status).toBe(400);

    const long = await handleRequest(
      new Request(
        `https://riverneil.pages.dev/api/suggest?q=${"a".repeat(256)}`,
      ),
      ENV,
      { fetchImpl: makeSuggestFetchMock(), cache },
    );
    expect(long.status).toBe(400);
  });

  it("caches responses so repeated requests skip upstream", async () => {
    const fetchImpl = makeSuggestFetchMock();
    const cache = new MemoryCache();

    await handleRequest(await suggestRequest(), ENV, { fetchImpl, cache });
    await handleRequest(await suggestRequest(), ENV, { fetchImpl, cache });

    // One upstream call per suggestion source on the first request only.
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe("worker /api/browse", () => {
  it("rejects unknown categories", async () => {
    const response = await handleRequest(
      new Request("https://riverneil.pages.dev/api/browse?category=nope"),
      ENV,
      {
        fetchImpl: makeSearchFetchMock(),
        cache: new MemoryCache(),
      },
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("UNKNOWN_CATEGORY");
  });

  it("returns video items for a known category", async () => {
    const fetchImpl = makeSearchFetchMock();
    const response = await handleRequest(
      new Request("https://riverneil.pages.dev/api/browse?category=chill"),
      ENV,
      {
        fetchImpl,
        cache: new MemoryCache(),
      },
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      category: string;
      items: unknown[];
    };
    expect(body.category).toBe("chill");
    expect(body.items).toHaveLength(1);
    expect(fetchImpl.mock.calls[0][0].toString()).toContain("q=chill");
  });

  it("caches per category", async () => {
    const fetchImpl = makeSearchFetchMock();
    const cache = new MemoryCache();
    const request = () =>
      new Request("https://riverneil.pages.dev/api/browse?category=chill");

    const first = await handleRequest(request(), ENV, { fetchImpl, cache });
    expect(first.headers.get("cf-cache-status")).toBeNull();

    const second = await handleRequest(request(), ENV, { fetchImpl, cache });
    expect(second.headers.get("cf-cache-status")).toBe("HIT");
    // First request: category search + duration enrichment; second: cache hit.
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

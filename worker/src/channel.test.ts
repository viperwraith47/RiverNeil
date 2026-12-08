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
    channelId: "UCexample",
    thumbnails: {
      medium: { url: "https://i.ytimg.com/vi/abc123/mqdefault.jpg" },
    },
  },
};

const UPSTREAM_CHANNEL_ITEM = {
  id: "UCexample",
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

function makeRoutingFetchMock(routes: Record<string, () => Response>) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    for (const [pattern, respond] of Object.entries(routes)) {
      if (url.includes(pattern)) return respond();
    }
    return searchResponse([]);
  });
}

function channelRequest(channelId = "UCexample", extra = "") {
  return new Request(
    `https://riverneil.pages.dev/api/channel?channelId=${channelId}${extra}`,
  );
}

describe("worker /api/channel", () => {
  it("returns channel metadata and videos", async () => {
    const fetchImpl = makeRoutingFetchMock({
      "/youtube/v3/channels": () => channelResponse(),
      "/youtube/v3/search": () => searchResponse(),
    });
    const response = await handleRequest(await channelRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      channel: { id: string; title: string };
      items: { channelId: string }[];
    };
    expect(body.channel.id).toBe("UCexample");
    expect(body.channel.title).toBe("Lofi Girl");
    expect(body.items).toHaveLength(1);
    expect(body.items[0].channelId).toBe("UCexample");

    const calls = fetchImpl.mock.calls.map((call) => call[0].toString());
    expect(calls.some((url) => url.includes("youtube/v3/channels"))).toBe(true);
    expect(calls.some((url) => url.includes("channelId=UCexample"))).toBe(true);
  });

  it("rejects missing channelId", async () => {
    const response = await handleRequest(
      new Request("https://riverneil.pages.dev/api/channel"),
      ENV,
      {
        fetchImpl: makeRoutingFetchMock({}),
        cache: new MemoryCache(),
      },
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("MISSING_CHANNEL_ID");
  });

  it("returns 404 when the channel does not exist", async () => {
    const fetchImpl = makeRoutingFetchMock({
      "/youtube/v3/channels": () => channelResponse([]),
      "/youtube/v3/search": () => searchResponse(),
    });
    const response = await handleRequest(await channelRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });
    expect(response.status).toBe(404);
  });

  it("caches responses", async () => {
    const fetchImpl = makeRoutingFetchMock({
      "/youtube/v3/channels": () => channelResponse(),
      "/youtube/v3/search": () => searchResponse(),
    });
    const cache = new MemoryCache();

    await handleRequest(await channelRequest(), ENV, { fetchImpl, cache });
    await handleRequest(await channelRequest(), ENV, { fetchImpl, cache });

    // First request: channel info + videos + duration enrichment (all cached).
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
});

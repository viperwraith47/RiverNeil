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
  id: { videoId: "rel1" },
  snippet: {
    title: "Related Track",
    channelTitle: "Related Artist",
    channelId: "UCrelated",
    thumbnails: {
      medium: { url: "https://i.ytimg.com/vi/rel1/mqdefault.jpg" },
    },
  },
};

function searchResponse(items: unknown[] = [UPSTREAM_ITEM]): Response {
  return new Response(JSON.stringify({ items }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function makeFetchMock(response: Response) {
  return vi.fn(async (_input: RequestInfo | URL) => response.clone());
}

function relatedRequest(videoId = "abc123", extra = "") {
  return new Request(
    `https://riverneil.pages.dev/api/related?videoId=${videoId}${extra}`,
  );
}

describe("worker /api/related", () => {
  it("returns videos for a valid videoId", async () => {
    const fetchImpl = makeFetchMock(searchResponse());
    const response = await handleRequest(await relatedRequest(), ENV, {
      fetchImpl,
      cache: new MemoryCache(),
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as { items: { id: string }[] };
    expect(body.items).toHaveLength(1);
    expect(body.items[0].id).toBe("rel1");
    expect(fetchImpl.mock.calls[0][0].toString()).toContain(
      "relatedToVideoId=abc123",
    );
  });

  it("rejects missing videoId", async () => {
    const response = await handleRequest(
      new Request("https://riverneil.pages.dev/api/related"),
      ENV,
      {
        fetchImpl: makeFetchMock(searchResponse()),
        cache: new MemoryCache(),
      },
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("MISSING_VIDEO_ID");
  });

  it("caches responses", async () => {
    const fetchImpl = makeFetchMock(searchResponse());
    const cache = new MemoryCache();

    const first = await handleRequest(await relatedRequest(), ENV, {
      fetchImpl,
      cache,
    });
    expect(first.headers.get("cf-cache-status")).toBeNull();

    const second = await handleRequest(await relatedRequest(), ENV, {
      fetchImpl,
      cache,
    });
    expect(second.headers.get("cf-cache-status")).toBe("HIT");
    // First request: related search + duration enrichment; second: cache hit.
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

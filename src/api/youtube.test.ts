import { afterEach, describe, expect, it, vi } from "vitest";
import { discoverVideos, searchVideos } from "./youtube";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("searchVideos", () => {
  it("calls the Worker proxy on the same origin", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({
        items: [
          {
            id: "abc123",
            title: "Lo-fi Beats",
            channel: "Lofi Girl",
            thumbnail: "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
          },
        ],
      }),
    );

    const results = await searchVideos("lofi");

    expect(results).toEqual([
      {
        id: "abc123",
        title: "Lo-fi Beats",
        channel: "Lofi Girl",
        thumbnail: "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
      },
    ]);
    const url = fetchMock.mock.calls[0][0].toString();
    expect(url).toContain("/api/search");
    expect(url).toContain("q=lofi");
    expect(url).toContain("maxResults=24");
    expect(url).not.toContain("youtube.com");
  });

  it("throws the proxy error message on failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(
        {
          error: { message: "The request cannot be completed (quotaExceeded)" },
        },
        502,
      ),
    );

    await expect(searchVideos("lofi")).rejects.toThrow("quotaExceeded");
  });

  it("uses the configured API base URL when set", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.riverneil.dev");
    vi.resetModules();
    const { searchVideos: search } = await import("./youtube");

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse({ items: [] }));

    await search("lofi");
    expect(fetchMock.mock.calls[0][0].toString()).toContain(
      "https://api.riverneil.dev/api/search",
    );
  });

  it("returns demo catalog results when demo mode is enabled", async () => {
    vi.stubEnv("VITE_DEMO_MODE", "true");
    vi.resetModules();
    const { searchVideos: search } = await import("./youtube");

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse({ items: [] }));

    const results = await search("lofi hip hop radio");
    expect(results.length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("discoverVideos", () => {
  it("calls the Worker proxy on the same origin", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse({
        items: [
          {
            id: "abc123",
            title: "Lo-fi Beats",
            channel: "Lofi Girl",
            thumbnail: "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
            duration: 225,
          },
        ],
      }),
    );

    const results = await discoverVideos();

    expect(results).toEqual([
      {
        id: "abc123",
        title: "Lo-fi Beats",
        channel: "Lofi Girl",
        thumbnail: "https://i.ytimg.com/vi/abc123/mqdefault.jpg",
        duration: 225,
      },
    ]);
    const url = fetchMock.mock.calls[0][0].toString();
    expect(url).toContain("/api/discover");
    expect(url).toContain("maxResults=24");
    expect(url).not.toContain("youtube.com");
  });

  it("throws the proxy error message on failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(
        {
          error: { message: "The request cannot be completed (quotaExceeded)" },
        },
        502,
      ),
    );

    await expect(discoverVideos()).rejects.toThrow("quotaExceeded");
  });

  it("returns a deterministic demo catalog when demo mode is enabled", async () => {
    vi.stubEnv("VITE_DEMO_MODE", "true");
    vi.resetModules();
    const { discoverVideos: discover } = await import("./youtube");

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse({ items: [] }));

    const results = await discover();
    expect(results.length).toBe(12);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

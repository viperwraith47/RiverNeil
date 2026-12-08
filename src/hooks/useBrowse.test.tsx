import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BROWSE_CATEGORIES } from "../lib/browse";
import { useBrowse } from "./useBrowse";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function okRow(slug: string) {
  return jsonResponse({
    category: slug,
    title: slug,
    items: [],
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useBrowse", () => {
  it("loads multiple categories in parallel", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      const match = url.match(/category=([^&]+)/);
      const slug = match ? decodeURIComponent(match[1]) : "";
      return okRow(slug);
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useBrowse());
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.rows).toHaveLength(BROWSE_CATEGORIES.length);
    expect(result.current.rows.map((row) => row.category)).toEqual(
      BROWSE_CATEGORIES.map((category) => category.slug),
    );
    expect(fetchMock).toHaveBeenCalledTimes(BROWSE_CATEGORIES.length);
  });

  it("surfaces per-row errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.includes("category=sleep")) {
          return jsonResponse({ error: { message: "Worker exploded" } }, 502);
        }
        return okRow("");
      }),
    );

    const { result } = renderHook(() => useBrowse());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.errors.sleep).toBe("Worker exploded");
    expect(result.current.rows).toHaveLength(BROWSE_CATEGORIES.length - 1);
  });

  it("retry refetches and clears errors", async () => {
    let fail = true;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (fail && url.includes("category=sleep")) {
        return jsonResponse({ error: { message: "Worker exploded" } }, 502);
      }
      return okRow("");
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useBrowse());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.errors.sleep).toBeDefined();

    fail = false;
    act(() => {
      result.current.retry();
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.rows).toHaveLength(BROWSE_CATEGORIES.length);
      expect(result.current.errors.sleep).toBeUndefined();
    });
  });
});

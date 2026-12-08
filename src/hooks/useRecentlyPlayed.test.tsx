import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";
import type { Video } from "../lib/types";
import { useRecentlyPlayed } from "./useRecentlyPlayed";

const supabaseMock = vi.hoisted(() => ({
  configured: false,
  rows: [] as Array<Record<string, unknown>>,
  fetchError: null as Error | null,
  upsertError: null as Error | null,
}));

vi.mock("../api/supabase", () => ({
  get isSupabaseConfigured() {
    return supabaseMock.configured;
  },
  get supabase() {
    if (!supabaseMock.configured) return null;
    return {
      from: () => ({
        select: () => ({
          order: async (_column: string, options: { ascending?: boolean }) => {
            const rows = [...supabaseMock.rows];
            rows.sort((a, b) => {
              const left = String(a.played_at ?? "");
              const right = String(b.played_at ?? "");
              return options.ascending
                ? left.localeCompare(right)
                : right.localeCompare(left);
            });
            return {
              data: rows,
              error: supabaseMock.fetchError,
            };
          },
        }),
        upsert: async () => ({ error: supabaseMock.upsertError }),
      }),
    };
  },
}));

const USER: User = { id: "user-1" } as User;

function makeVideo(id: string): Video {
  return { id, title: `Video ${id}`, channel: "Channel", thumbnail: "" };
}

describe("useRecentlyPlayed", () => {
  beforeEach(() => {
    supabaseMock.configured = false;
    supabaseMock.rows = [];
    supabaseMock.fetchError = null;
    supabaseMock.upsertError = null;
    window.localStorage.clear();
  });

  it("records anonymously and persists to localStorage", () => {
    const { result } = renderHook(() => useRecentlyPlayed(null));
    const video = makeVideo("v1");

    act(() => {
      void result.current.recordPlay(video);
    });

    expect(result.current.recents).toHaveLength(1);
    expect(result.current.recents[0].id).toBe("v1");
    const stored = JSON.parse(
      window.localStorage.getItem("riverneil:recentlyPlayed") ?? "[]",
    ) as Video[];
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe("v1");
  });

  it("dedupes by video id, moving the video to the front", () => {
    const { result } = renderHook(() => useRecentlyPlayed(null));
    act(() => {
      void result.current.recordPlay(makeVideo("v1"));
      void result.current.recordPlay(makeVideo("v2"));
      void result.current.recordPlay(makeVideo("v1"));
    });

    expect(result.current.recents.map((video) => video.id)).toEqual([
      "v1",
      "v2",
    ]);
  });

  it("caps anonymous history at 24 entries", () => {
    const { result } = renderHook(() => useRecentlyPlayed(null));
    act(() => {
      for (let index = 0; index < 25; index += 1) {
        void result.current.recordPlay(makeVideo(`v${index}`));
      }
    });

    expect(result.current.recents).toHaveLength(24);
    expect(result.current.recents[0].id).toBe("v24");
  });

  it("loads cloud history ordered most recent first", async () => {
    supabaseMock.configured = true;
    supabaseMock.rows = [
      {
        video_id: "old",
        title: "Old",
        channel: "C",
        thumbnail: "",
        duration: 10,
        played_at: "2026-12-01T00:00:00.000Z",
      },
      {
        video_id: "new",
        title: "New",
        channel: "C",
        thumbnail: "",
        duration: 20,
        played_at: "2026-12-02T00:00:00.000Z",
      },
    ];

    const { result } = renderHook(() => useRecentlyPlayed(USER));

    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.recents.map((video) => video.id)).toEqual([
      "new",
      "old",
    ]);
  });

  it("records a play optimistically in cloud mode", async () => {
    supabaseMock.configured = true;
    supabaseMock.rows = [
      {
        video_id: "v1",
        title: "V1",
        channel: "C",
        thumbnail: "",
        duration: 10,
        played_at: "2026-12-01T00:00:00.000Z",
      },
    ];

    const { result } = renderHook(() => useRecentlyPlayed(USER));
    await waitFor(() => expect(result.current.recents).toHaveLength(1));

    act(() => {
      void result.current.recordPlay(makeVideo("v2"));
    });

    expect(result.current.recents.map((video) => video.id)).toEqual([
      "v2",
      "v1",
    ]);
    expect(result.current.error).toBeNull();
  });

  it("rolls back the optimistic update and rethrows on upsert errors", async () => {
    supabaseMock.configured = true;
    supabaseMock.rows = [];
    supabaseMock.upsertError = new Error("upsert boom");

    const { result } = renderHook(() => useRecentlyPlayed(USER));
    await waitFor(() => expect(result.current.loaded).toBe(true));

    await act(async () => {
      await expect(result.current.recordPlay(makeVideo("v1"))).rejects.toThrow(
        "upsert boom",
      );
    });

    expect(result.current.recents).toHaveLength(0);
    expect(result.current.error).toBe("upsert boom");
  });
});

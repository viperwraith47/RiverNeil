import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";
import type { Video } from "../lib/types";
import { useLikedSongs } from "./useLikedSongs";

interface FakeError {
  message: string;
}

interface SelectResult {
  data: unknown[];
  error: FakeError | null;
}

const mocks = vi.hoisted(() => {
  let selectResult: SelectResult = { data: [], error: null };
  let insertResult: { error: FakeError | null } = { error: null };
  let deleteResult: { error: FakeError | null } = { error: null };
  let clientValue: unknown = null;
  const query = {
    select: () => ({ order: () => selectResult }),
    insert: () => insertResult,
    delete: () => ({ eq: () => ({ eq: () => deleteResult }) }),
  };
  return {
    configured: false,
    get client() {
      return clientValue;
    },
    setClient: (value: unknown) => {
      clientValue = value;
    },
    makeClient: () => ({ from: () => query }),
    setSelect: (result: SelectResult) => {
      selectResult = result;
    },
    setInsert: (result: { error: FakeError | null }) => {
      insertResult = result;
    },
    setDelete: (result: { error: FakeError | null }) => {
      deleteResult = result;
    },
  };
});

vi.mock("../api/supabase", () => ({
  get isSupabaseConfigured() {
    return mocks.configured;
  },
  get supabase() {
    return mocks.client;
  },
}));

const user: User = { id: "u1" } as User;

const video: Video = {
  id: "v1",
  title: "Lo-fi Beats",
  channel: "Lofi Girl",
  thumbnail: "t1",
  duration: 225,
};

const row = {
  video_id: "v1",
  title: "Lo-fi Beats",
  channel: "Lofi Girl",
  thumbnail: "t1",
  duration: 225,
  added_at: "2026-12-01T00:00:00Z",
};

describe("useLikedSongs", () => {
  describe("anonymous mode", () => {
    beforeEach(() => {
      mocks.configured = false;
      mocks.setClient(null);
      window.localStorage.clear();
    });

    it("toggles liked state optimistically", async () => {
      const { result } = renderHook(() => useLikedSongs(null));

      await act(async () => {
        await result.current.toggleLiked(video);
      });
      expect(result.current.isLiked(video.id)).toBe(true);
      expect(result.current.likedSongs).toHaveLength(1);
      expect(result.current.likedSongs[0].id).toBe(video.id);

      await act(async () => {
        await result.current.toggleLiked(video);
      });
      expect(result.current.isLiked(video.id)).toBe(false);
      expect(result.current.likedSongs).toHaveLength(0);
    });

    it("persists liked songs to localStorage", async () => {
      const { result } = renderHook(() => useLikedSongs(null));

      await act(async () => {
        await result.current.toggleLiked(video);
      });

      expect(result.current.loaded).toBe(true);
      expect(result.current.error).toBeNull();
      const stored = JSON.parse(
        window.localStorage.getItem("riverneil:likedSongs") ?? "[]",
      ) as Video[];
      expect(stored).toHaveLength(1);
      expect(stored[0].id).toBe(video.id);
    });
  });

  describe("cloud mode", () => {
    beforeEach(() => {
      mocks.configured = true;
      mocks.setClient(mocks.makeClient());
      mocks.setSelect({ data: [], error: null });
      mocks.setInsert({ error: null });
      mocks.setDelete({ error: null });
      window.localStorage.clear();
    });

    it("loads liked songs on mount", async () => {
      mocks.setSelect({ data: [row], error: null });
      const { result } = renderHook(() => useLikedSongs(user));

      await waitFor(() => expect(result.current.loaded).toBe(true));
      expect(result.current.likedSongs).toHaveLength(1);
      expect(result.current.likedSongs[0].title).toBe("Lo-fi Beats");
      expect(result.current.isLiked(video.id)).toBe(true);
    });

    it("toggles liked state optimistically", async () => {
      const { result } = renderHook(() => useLikedSongs(user));
      await waitFor(() => expect(result.current.loaded).toBe(true));

      await act(async () => {
        await result.current.toggleLiked(video);
      });
      expect(result.current.isLiked(video.id)).toBe(true);

      await act(async () => {
        await result.current.toggleLiked(video);
      });
      expect(result.current.isLiked(video.id)).toBe(false);
      expect(result.current.likedSongs).toHaveLength(0);
    });

    it("rolls back on error", async () => {
      mocks.setInsert({ error: { message: "boom" } });
      const { result } = renderHook(() => useLikedSongs(user));
      await waitFor(() => expect(result.current.loaded).toBe(true));

      await act(async () => {
        await expect(result.current.toggleLiked(video)).rejects.toThrow("boom");
      });
      expect(result.current.isLiked(video.id)).toBe(false);
      expect(result.current.likedSongs).toHaveLength(0);
      expect(result.current.error).toBe("boom");
    });
  });
});

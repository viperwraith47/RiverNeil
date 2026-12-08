import { act, renderHook, waitFor } from "@testing-library/react";
import type { User } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Channel } from "../lib/types";
import { useFollowedChannels } from "./useFollowedChannels";

const mockState = vi.hoisted(() => ({
  configured: false,
  client: null as unknown,
}));

vi.mock("../api/supabase", () => ({
  get isSupabaseConfigured() {
    return mockState.configured;
  },
  get supabase() {
    return mockState.client;
  },
}));

const CHANNEL: Channel = {
  id: "channel-1",
  title: "Lo-Fi Beats",
  thumbnail: "https://example.com/thumb.jpg",
};

const USER = { id: "user-1" } as User;

interface FakeClientOptions {
  rows?: Array<Record<string, unknown>>;
  insertError?: string | null;
  deleteError?: string | null;
  selectError?: string | null;
}

function fakeClient(options: FakeClientOptions = {}) {
  const {
    rows = [],
    insertError = null,
    deleteError = null,
    selectError = null,
  } = options;
  const base = {
    select: () => base,
    order: () =>
      Promise.resolve({
        data: rows,
        error: selectError ? { message: selectError } : null,
      }),
    eq: () => base,
    delete: () => {
      const pending = Promise.resolve({
        error: deleteError ? { message: deleteError } : null,
      });
      return Object.assign(pending, { eq: () => pending });
    },
    insert: () =>
      Promise.resolve({
        data: null,
        error: insertError ? { message: insertError } : null,
      }),
  };
  return { from: () => base };
}

describe("useFollowedChannels", () => {
  beforeEach(() => {
    mockState.configured = false;
    mockState.client = null;
    window.localStorage.clear();
  });

  it("toggles follow optimistically for anonymous users", async () => {
    const { result } = renderHook(() => useFollowedChannels(null));

    expect(result.current.isFollowing(CHANNEL.id)).toBe(false);

    await act(async () => {
      await result.current.toggleFollow(CHANNEL);
    });

    expect(result.current.isFollowing(CHANNEL.id)).toBe(true);
    expect(result.current.channels).toEqual([CHANNEL]);
    expect(window.localStorage.getItem("riverneil:followedChannels")).toContain(
      CHANNEL.id,
    );

    await act(async () => {
      await result.current.toggleFollow(CHANNEL);
    });

    expect(result.current.isFollowing(CHANNEL.id)).toBe(false);
    expect(result.current.channels).toEqual([]);
  });

  it("persists followed channels for anonymous users", async () => {
    const { result } = renderHook(() => useFollowedChannels(null));

    await act(async () => {
      await result.current.toggleFollow(CHANNEL);
    });

    const stored = window.localStorage.getItem("riverneil:followedChannels");
    expect(stored).not.toBeNull();
    expect(JSON.parse(stored as string)).toEqual([CHANNEL]);
  });

  it("loads followed channels from the cloud on mount", async () => {
    mockState.configured = true;
    mockState.client = fakeClient({
      rows: [
        {
          channel_id: "channel-1",
          channel_title: "Lo-Fi Beats",
          channel_thumb: "https://example.com/thumb.jpg",
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    });

    const { result } = renderHook(() => useFollowedChannels(USER));

    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.channels).toEqual([CHANNEL]);
    expect(result.current.isFollowing("channel-1")).toBe(true);
  });

  it("toggles follow optimistically in cloud mode", async () => {
    mockState.configured = true;
    mockState.client = fakeClient({ rows: [] });

    const { result } = renderHook(() => useFollowedChannels(USER));
    await waitFor(() => expect(result.current.loaded).toBe(true));

    await act(async () => {
      await result.current.toggleFollow(CHANNEL);
    });

    expect(result.current.isFollowing(CHANNEL.id)).toBe(true);
    expect(result.current.channels).toEqual([CHANNEL]);

    await act(async () => {
      await result.current.toggleFollow(CHANNEL);
    });

    expect(result.current.isFollowing(CHANNEL.id)).toBe(false);
    expect(result.current.channels).toEqual([]);
  });

  it("rolls back and surfaces an error when the insert fails", async () => {
    mockState.configured = true;
    mockState.client = fakeClient({ rows: [], insertError: "insert failed" });

    const { result } = renderHook(() => useFollowedChannels(USER));
    await waitFor(() => expect(result.current.loaded).toBe(true));

    await act(async () => {
      await expect(result.current.toggleFollow(CHANNEL)).rejects.toThrow(
        "insert failed",
      );
    });

    expect(result.current.isFollowing(CHANNEL.id)).toBe(false);
    expect(result.current.channels).toEqual([]);
    expect(result.current.error).toBe("insert failed");
  });
});

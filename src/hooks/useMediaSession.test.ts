import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useMediaSession } from "./useMediaSession";
import type { PlayerStatus } from "./useYoutubePlayer";
import type { Video } from "../lib/types";

const originalMediaSessionDescriptor = Object.getOwnPropertyDescriptor(
  navigator,
  "mediaSession",
);

function mockMediaSession() {
  const mediaSession = {
    metadata: null as MediaMetadata | null,
    playbackState: "",
    setActionHandler: vi.fn(),
  };
  Object.defineProperty(navigator, "mediaSession", {
    configurable: true,
    value: mediaSession,
  });
  return mediaSession;
}

function restoreMediaSession() {
  if (originalMediaSessionDescriptor) {
    Object.defineProperty(
      navigator,
      "mediaSession",
      originalMediaSessionDescriptor,
    );
  } else {
    delete (navigator as unknown as Record<string, unknown>).mediaSession;
  }
}

afterEach(() => {
  restoreMediaSession();
});

const videoA: Video = {
  id: "a",
  title: "Song A",
  channel: "Artist A",
  thumbnail: "https://example.com/a.jpg",
};

const videoB: Video = {
  id: "b",
  title: "Song B",
  channel: "Artist B",
  thumbnail: "",
};

function renderWithDefaults() {
  return renderHook(
    ({ video, status }: { video: Video | null; status: PlayerStatus }) =>
      useMediaSession({
        video,
        status,
        handlers: {
          onTogglePlay: vi.fn(),
          onPrevious: vi.fn(),
          onNext: vi.fn(),
          onSeek: vi.fn(),
        },
      }),
    {
      initialProps: {
        video: videoA as Video | null,
        status: "idle" as PlayerStatus,
      },
    },
  );
}

describe("useMediaSession", () => {
  it("sets metadata on video change", () => {
    const mediaSession = mockMediaSession();
    const { rerender } = renderWithDefaults();

    expect(mediaSession.metadata).not.toBeNull();
    expect(mediaSession.metadata?.title).toBe("Song A");
    expect(mediaSession.metadata?.artist).toBe("Artist A");
    expect(mediaSession.metadata?.artwork).toEqual([
      {
        src: "https://example.com/a.jpg",
        sizes: "640x360",
        type: "image/jpeg",
      },
    ]);

    rerender({ video: videoB, status: "idle" });

    expect(mediaSession.metadata?.title).toBe("Song B");
    expect(mediaSession.metadata?.artist).toBe("Artist B");
    expect(mediaSession.metadata?.artwork).toEqual([]);
  });

  it("skips action handler setup when unsupported", () => {
    const mediaSession = mockMediaSession();
    delete (navigator as unknown as Record<string, unknown>).mediaSession;

    expect(() => renderWithDefaults()).not.toThrow();
    expect(mediaSession.setActionHandler).not.toHaveBeenCalled();
  });

  it("updates playbackState from status", () => {
    const mediaSession = mockMediaSession();
    const { rerender } = renderWithDefaults();

    rerender({ video: videoA, status: "playing" });
    expect(mediaSession.playbackState).toBe("playing");

    rerender({ video: videoA, status: "paused" });
    expect(mediaSession.playbackState).toBe("paused");

    rerender({ video: videoA, status: "buffering" });
    expect(mediaSession.playbackState).toBe("none");
  });

  it("wires action handlers", () => {
    const mediaSession = mockMediaSession();
    const onSeek = vi.fn();
    const onTogglePlay = vi.fn();
    const onPrevious = vi.fn();
    const onNext = vi.fn();

    renderHook(() =>
      useMediaSession({
        video: videoA,
        status: "idle",
        handlers: { onTogglePlay, onPrevious, onNext, onSeek },
      }),
    );

    expect(mediaSession.setActionHandler).toHaveBeenCalledWith(
      "play",
      expect.any(Function),
    );
    expect(mediaSession.setActionHandler).toHaveBeenCalledWith(
      "pause",
      expect.any(Function),
    );
    expect(mediaSession.setActionHandler).toHaveBeenCalledWith(
      "previoustrack",
      expect.any(Function),
    );
    expect(mediaSession.setActionHandler).toHaveBeenCalledWith(
      "nexttrack",
      expect.any(Function),
    );
    expect(mediaSession.setActionHandler).toHaveBeenCalledWith(
      "seekto",
      expect.any(Function),
    );

    const seektoCall = mediaSession.setActionHandler.mock.calls.find(
      ([action]) => action === "seekto",
    );
    const seektoHandler = seektoCall?.[1] as (details: {
      seekTime?: number;
    }) => void;
    seektoHandler({ seekTime: 42 });
    expect(onSeek).toHaveBeenCalledWith(42);
  });

  it("sets metadata null without a video", () => {
    const mediaSession = mockMediaSession();
    const { rerender } = renderWithDefaults();

    rerender({ video: null, status: "idle" });

    expect(mediaSession.metadata).toBeNull();
  });
});

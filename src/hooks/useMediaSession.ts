import { useEffect, useRef } from "react";
import type { PlayerStatus } from "./useYoutubePlayer";
import type { Video } from "../lib/types";

export interface MediaSessionHandlers {
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
}

export interface UseMediaSessionArgs {
  video: Video | null;
  status: PlayerStatus;
  handlers: MediaSessionHandlers;
}

function buildMetadata(video: Video): MediaMetadata {
  const payload = {
    title: video.title,
    artist: video.channel,
    artwork: video.thumbnail
      ? [{ src: video.thumbnail, sizes: "640x360", type: "image/jpeg" }]
      : [],
  };
  if (typeof MediaMetadata !== "undefined") {
    return new MediaMetadata(payload);
  }
  return payload as unknown as MediaMetadata;
}

export function useMediaSession({
  video,
  status,
  handlers,
}: UseMediaSessionArgs): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!("mediaSession" in navigator)) {
      return;
    }
    const mediaSession = navigator.mediaSession;

    if (!video) {
      mediaSession.metadata = null;
      return;
    }
    mediaSession.metadata = buildMetadata(video);
  }, [video]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) {
      return;
    }
    navigator.mediaSession.playbackState =
      status === "playing"
        ? "playing"
        : status === "paused"
          ? "paused"
          : "none";
  }, [status]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) {
      return;
    }
    const mediaSession = navigator.mediaSession;
    if (typeof mediaSession.setActionHandler !== "function") {
      return;
    }

    mediaSession.setActionHandler("play", () =>
      handlersRef.current.onTogglePlay(),
    );
    mediaSession.setActionHandler("pause", () =>
      handlersRef.current.onTogglePlay(),
    );
    mediaSession.setActionHandler("previoustrack", () =>
      handlersRef.current.onPrevious(),
    );
    mediaSession.setActionHandler("nexttrack", () =>
      handlersRef.current.onNext(),
    );
    mediaSession.setActionHandler("seekto", (details) => {
      if (details.seekTime !== undefined) {
        handlersRef.current.onSeek(details.seekTime);
      }
    });
  }, []);
}

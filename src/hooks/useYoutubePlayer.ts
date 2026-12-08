import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { loadYouTubeIframeApi } from "../api/youtube";
import type { Video } from "../lib/types";

export type PlayerStatus =
  "idle" | "cued" | "buffering" | "playing" | "paused" | "ended";

interface UseYoutubePlayerArgs {
  containerRef: RefObject<HTMLDivElement | null>;
  onEnded: () => void;
  onError: () => void;
}

export function useYoutubePlayer({
  containerRef,
  onEnded,
  onError,
}: UseYoutubePlayerArgs) {
  const [apiReady, setApiReady] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [status, setStatus] = useState<PlayerStatus>("idle");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const playerRef = useRef<YTPlayer | null>(null);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);

  onEndedRef.current = onEnded;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    loadYouTubeIframeApi().then(() => {
      if (!cancelled) setApiReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!apiReady || !containerRef.current || playerRef.current) return;
    const player = new window.YT!.Player(containerRef.current, {
      playerVars: {
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          setPlayerReady(true);
        },
        onStateChange: (event) => {
          const state = event.data;
          if (state === window.YT!.PlayerState.PLAYING) {
            setStatus("playing");
          } else if (state === window.YT!.PlayerState.PAUSED) {
            setStatus("paused");
          } else if (state === window.YT!.PlayerState.BUFFERING) {
            setStatus("buffering");
          } else if (state === window.YT!.PlayerState.CUED) {
            setStatus("cued");
          } else if (state === window.YT!.PlayerState.ENDED) {
            setStatus("ended");
            onEndedRef.current();
          }
        },
        onError: () => {
          onErrorRef.current();
        },
      },
    });
    playerRef.current = player;
  }, [apiReady, containerRef]);

  useEffect(() => {
    return () => {
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (status !== "playing") return;
    const interval = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      setCurrentTime(player.getCurrentTime());
      const nextDuration = player.getDuration();
      if (nextDuration > 0) setDuration(nextDuration);
    }, 500);
    return () => window.clearInterval(interval);
  }, [status]);

  const playVideo = useCallback((video: Video) => {
    setStatus("buffering");
    playerRef.current?.loadVideoById(video.id);
  }, []);

  const cueVideo = useCallback((video: Video) => {
    playerRef.current?.cueVideoById(video.id);
  }, []);

  const stopVideo = useCallback(() => {
    playerRef.current?.stopVideo();
    setStatus("idle");
    setCurrentTime(0);
  }, []);

  const togglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (player.getPlayerState() === window.YT!.PlayerState.PLAYING) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  }, []);

  const seekTo = useCallback((seconds: number) => {
    playerRef.current?.seekTo(seconds, true);
  }, []);

  const setVolume = useCallback((volume: number) => {
    playerRef.current?.setVolume(Math.round(volume));
  }, []);

  return {
    ready: apiReady && playerReady,
    status,
    currentTime,
    duration,
    playVideo,
    cueVideo,
    stopVideo,
    togglePlay,
    seekTo,
    setVolume,
  };
}

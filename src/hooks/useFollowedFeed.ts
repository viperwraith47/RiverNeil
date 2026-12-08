import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchChannel, isDemoMode } from "../api/youtube";
import type { Channel, Video } from "../lib/types";

const MAX_FEED_VIDEOS = 24;

export function useFollowedFeed(channels: Channel[]) {
  const activeChannels = useMemo(
    () =>
      isDemoMode
        ? channels
        : channels.filter((channel) => !channel.id.startsWith("channel-")),
    [channels],
  );
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (activeChannels.length === 0) {
      setVideos([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all(
        activeChannels.map((channel) => fetchChannel(channel.id)),
      );
      const seen = new Map<string, Video>();
      for (const result of results) {
        for (const video of result.items) {
          if (!seen.has(video.id)) seen.set(video.id, video);
        }
      }
      setVideos([...seen.values()].slice(0, MAX_FEED_VIDEOS));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load feed.");
    } finally {
      setLoading(false);
    }
  }, [activeChannels]);

  useEffect(() => {
    void load();
  }, [load]);

  return { videos, loading, error, refresh: load };
}

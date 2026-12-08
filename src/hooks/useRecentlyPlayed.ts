import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../api/supabase";
import type { Video } from "../lib/types";
import { useLocalStorage } from "./useLocalStorage";

const LOCAL_KEY = "recentlyPlayed";
const MAX_RECENT = 24;

interface RecentlyPlayedRow {
  video_id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: number | null;
}

interface UseRecentlyPlayedResult {
  recents: Video[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  recordPlay: (video: Video) => Promise<void>;
  refresh: () => Promise<void>;
}

function mapRowsToVideos(rows: RecentlyPlayedRow[]): Video[] {
  return rows.map((row) => ({
    id: row.video_id,
    title: row.title,
    channel: row.channel,
    thumbnail: row.thumbnail,
    duration: row.duration ?? undefined,
  }));
}

function prependDeduped(videos: Video[], video: Video): Video[] {
  const rest = videos.filter((item) => item.id !== video.id);
  return [video, ...rest].slice(0, MAX_RECENT);
}

export function useRecentlyPlayed(user: User | null): UseRecentlyPlayedResult {
  const [recents, setRecents] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localRecents, setLocalRecents] = useLocalStorage<Video[]>(
    LOCAL_KEY,
    [],
  );

  const isAnonymous = !isSupabaseConfigured || !user;

  const fetchRecents = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: fetchError } = await supabase
      .from("recently_played")
      .select("video_id, title, channel, thumbnail, duration, played_at")
      .order("played_at", { ascending: false });
    if (fetchError) {
      setError(fetchError.message);
      setLoading(false);
      setLoaded(true);
      return;
    }
    setRecents(mapRowsToVideos((data ?? []) as RecentlyPlayedRow[]));
    setLoading(false);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (isAnonymous) {
      setRecents(localRecents);
      setError(null);
      setLoading(false);
      setLoaded(true);
      return;
    }
    setLoading(true);
    setLoaded(false);
    void fetchRecents();
  }, [isAnonymous, localRecents, fetchRecents]);

  const recordPlay = useCallback(
    async (video: Video) => {
      if (isAnonymous) {
        setLocalRecents((current) => prependDeduped(current, video));
        return;
      }
      setRecents((current) => prependDeduped(current, video));
      if (!supabase) return;
      const { error: upsertError } = await supabase
        .from("recently_played")
        .upsert(
          {
            user_id: user.id,
            video_id: video.id,
            title: video.title,
            channel: video.channel,
            thumbnail: video.thumbnail,
            duration: video.duration ?? null,
            played_at: new Date().toISOString(),
          },
          { onConflict: "user_id,video_id" },
        );
      if (upsertError) {
        setError(upsertError.message);
      }
    },
    [isAnonymous, user, setLocalRecents],
  );

  return {
    recents,
    loading,
    loaded,
    error,
    recordPlay,
    refresh: fetchRecents,
  };
}

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../api/supabase";
import type { Video } from "../lib/types";
import { useLocalStorage } from "./useLocalStorage";

export interface UseLikedSongsResult {
  likedSongs: Video[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  isLiked: (videoId: string) => boolean;
  toggleLiked: (video: Video) => Promise<void>;
  migrateLocalToCloud: () => Promise<void>;
  refresh: () => Promise<void>;
}

interface LikedSongRow {
  video_id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: number | null;
  added_at: string;
}

export function useLikedSongs(user: User | null): UseLikedSongsResult {
  const [localLiked, setLocalLiked] = useLocalStorage<Video[]>(
    "likedSongs",
    [],
  );
  const [cloudLiked, setCloudLiked] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAnonymous = !isSupabaseConfigured || !user;
  const likedSongs = isAnonymous ? localLiked : cloudLiked;

  const fetchLiked = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: fetchError } = await supabase
      .from("liked_songs")
      .select("video_id, title, channel, thumbnail, duration, added_at")
      .order("added_at", { ascending: false });
    if (fetchError) {
      setError(fetchError.message);
      setLoading(false);
      setLoaded(true);
      return;
    }
    setCloudLiked(
      ((data ?? []) as LikedSongRow[]).map((row) => ({
        id: row.video_id,
        title: row.title,
        channel: row.channel,
        thumbnail: row.thumbnail,
        duration: row.duration ?? undefined,
      })),
    );
    setLoading(false);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (isAnonymous) {
      setCloudLiked([]);
      setError(null);
      setLoading(false);
      setLoaded(true);
      return;
    }
    setLoading(true);
    setLoaded(false);
    void fetchLiked();
  }, [isAnonymous, fetchLiked]);

  const toggleLikedAnonymous = useCallback(
    (video: Video) => {
      setLocalLiked((current) =>
        current.some((item) => item.id === video.id)
          ? current.filter((item) => item.id !== video.id)
          : [video, ...current],
      );
    },
    [setLocalLiked],
  );

  const toggleLikedCloud = useCallback(
    async (video: Video) => {
      if (!supabase || !user) return;
      const previous = cloudLiked;
      const liked = previous.some((item) => item.id === video.id);

      if (liked) {
        setCloudLiked((current) =>
          current.filter((item) => item.id !== video.id),
        );
        const { error: deleteError } = await supabase
          .from("liked_songs")
          .delete()
          .eq("user_id", user.id)
          .eq("video_id", video.id);
        if (deleteError) {
          setCloudLiked(previous);
          setError(deleteError.message);
          throw new Error(deleteError.message);
        }
        return;
      }

      setCloudLiked((current) => [video, ...current]);
      const { error: insertError } = await supabase.from("liked_songs").insert({
        user_id: user.id,
        video_id: video.id,
        title: video.title,
        channel: video.channel,
        thumbnail: video.thumbnail,
        duration: video.duration ?? null,
      });
      if (insertError) {
        setCloudLiked(previous);
        setError(insertError.message);
        throw new Error(insertError.message);
      }
    },
    [cloudLiked, user],
  );

  const toggleLiked = useCallback(
    (video: Video): Promise<void> => {
      if (isAnonymous) {
        toggleLikedAnonymous(video);
        return Promise.resolve();
      }
      return toggleLikedCloud(video);
    },
    [isAnonymous, toggleLikedAnonymous, toggleLikedCloud],
  );

  const isLiked = useCallback(
    (videoId: string) => likedSongs.some((item) => item.id === videoId),
    [likedSongs],
  );

  const refresh = useCallback(async () => {
    if (isAnonymous) return;
    await fetchLiked();
  }, [isAnonymous, fetchLiked]);

  const migrateLocalToCloud = useCallback(async () => {
    if (!supabase || !user) return;
    if (localLiked.length === 0) {
      setLocalLiked([]);
      return;
    }
    const rows = localLiked.map((video) => ({
      user_id: user.id,
      video_id: video.id,
      title: video.title,
      channel: video.channel,
      thumbnail: video.thumbnail,
      duration: video.duration ?? null,
    }));
    const { error: insertError } = await supabase
      .from("liked_songs")
      .upsert(rows, {
        onConflict: "user_id,video_id",
        ignoreDuplicates: true,
      });
    if (insertError) throw new Error(insertError.message);
    setLocalLiked([]);
  }, [localLiked, user, setLocalLiked]);

  return {
    likedSongs,
    loading,
    loaded,
    error,
    isLiked,
    toggleLiked,
    migrateLocalToCloud,
    refresh,
  };
}

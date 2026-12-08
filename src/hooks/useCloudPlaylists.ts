import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../api/supabase";
import { mapRowsToPlaylists } from "../lib/sync";
import type { Playlist, PlaylistRow, Video } from "../lib/types";

interface UseCloudPlaylistsResult {
  playlists: Playlist[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  createPlaylist: (name: string) => Promise<string | null>;
  deletePlaylist: (id: string) => Promise<void>;
  saveToPlaylist: (playlistId: string, video: Video) => Promise<void>;
  renamePlaylist: (id: string, name: string) => Promise<void>;
  appendToPlaylist: (id: string, videos: Video[]) => Promise<void>;
  replacePlaylistItems: (id: string, items: Video[]) => Promise<void>;
  setPlaylistPublic: (id: string, isPublic: boolean) => Promise<void>;
  uploadPlaylist: (playlist: Playlist) => Promise<void>;
  refresh: () => Promise<void>;
}

export function useCloudPlaylists(user: User | null): UseCloudPlaylistsResult {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const playlistsRef = useRef<Playlist[]>([]);

  useEffect(() => {
    playlistsRef.current = playlists;
  }, [playlists]);

  const fetchPlaylists = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: fetchError } = await supabase
      .from("playlists")
      .select(
        "id, name, is_public, created_at, playlist_items(id, playlist_id, video_id, title, channel, thumbnail, duration, position, added_at)",
      )
      .order("created_at");
    if (fetchError) {
      setError(fetchError.message);
      setLoading(false);
      setLoaded(true);
      return;
    }
    setPlaylists(mapRowsToPlaylists((data ?? []) as PlaylistRow[]));
    setLoading(false);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !user) {
      setPlaylists([]);
      setError(null);
      setLoading(false);
      setLoaded(true);
      return;
    }
    setLoading(true);
    setLoaded(false);
    void fetchPlaylists();
  }, [user, fetchPlaylists]);

  const createPlaylist = useCallback(
    async (name: string): Promise<string | null> => {
      if (!supabase) throw new Error("Supabase is not configured");
      if (!user) throw new Error("Sign in to create playlists");
      const id = crypto.randomUUID();
      const playlist: Playlist = {
        id,
        name,
        createdAt: Date.now(),
        items: [],
      };
      setPlaylists((current) => [...current, playlist]);
      const { error: insertError } = await supabase
        .from("playlists")
        .insert({ id, name, owner_id: user.id });
      if (insertError) {
        setPlaylists((current) => current.filter((item) => item.id !== id));
        setError(insertError.message);
        throw new Error(insertError.message);
      }
      return id;
    },
    [user],
  );

  const deletePlaylist = useCallback(
    async (id: string) => {
      if (!supabase) throw new Error("Supabase is not configured");
      const previous = playlists;
      setPlaylists((current) =>
        current.filter((playlist) => playlist.id !== id),
      );
      const { error: deleteError } = await supabase
        .from("playlists")
        .delete()
        .eq("id", id);
      if (deleteError) {
        setPlaylists(previous);
        setError(deleteError.message);
        throw new Error(deleteError.message);
      }
    },
    [playlists],
  );

  const renamePlaylist = useCallback(
    async (id: string, name: string) => {
      if (!supabase) throw new Error("Supabase is not configured");
      const trimmed = name.trim();
      if (!trimmed) return;

      const previous = playlists;
      setPlaylists((current) =>
        current.map((playlist) =>
          playlist.id === id ? { ...playlist, name: trimmed } : playlist,
        ),
      );
      const { error: updateError } = await supabase
        .from("playlists")
        .update({ name: trimmed })
        .eq("id", id);
      if (updateError) {
        setPlaylists(previous);
        setError(updateError.message);
        throw new Error(updateError.message);
      }
    },
    [playlists],
  );

  const appendToPlaylist = useCallback(async (id: string, videos: Video[]) => {
    if (!supabase) throw new Error("Supabase is not configured");
    const target = playlistsRef.current.find((playlist) => playlist.id === id);
    if (!target || videos.length === 0) return;

    const fresh = videos.filter(
      (video) => !target.items.some((item) => item.id === video.id),
    );
    if (fresh.length === 0) return;

    const previous = playlistsRef.current;
    const next = playlistsRef.current.map((playlist) =>
      playlist.id === id
        ? { ...playlist, items: [...playlist.items, ...fresh] }
        : playlist,
    );
    setPlaylists(next);
    playlistsRef.current = next;

    const { error: insertError } = await supabase.from("playlist_items").insert(
      fresh.map((video, index) => ({
        playlist_id: id,
        video_id: video.id,
        title: video.title,
        channel: video.channel,
        thumbnail: video.thumbnail,
        duration: video.duration ?? null,
        position: target.items.length + index,
      })),
    );
    if (insertError) {
      setPlaylists(previous);
      setError(insertError.message);
      throw new Error(insertError.message);
    }
  }, []);

  const replacePlaylistItems = useCallback(
    async (id: string, items: Video[]) => {
      if (!supabase) throw new Error("Supabase is not configured");
      const previous = playlistsRef.current;
      setPlaylists((current) =>
        current.map((playlist) =>
          playlist.id === id ? { ...playlist, items } : playlist,
        ),
      );
      const { data: existing, error: listError } = await supabase
        .from("playlist_items")
        .select("video_id")
        .eq("playlist_id", id);
      if (listError) {
        setPlaylists(previous);
        setError(listError.message);
        throw new Error(listError.message);
      }

      const removedIds = (existing ?? [])
        .map((row) => row.video_id)
        .filter(
          (videoId: string) => !items.some((video) => video.id === videoId),
        );
      if (removedIds.length > 0) {
        const { error: deleteError } = await supabase
          .from("playlist_items")
          .delete()
          .eq("playlist_id", id)
          .in("video_id", removedIds);
        if (deleteError) {
          setPlaylists(previous);
          setError(deleteError.message);
          throw new Error(deleteError.message);
        }
      }

      if (items.length > 0) {
        const { error: upsertError } = await supabase
          .from("playlist_items")
          .upsert(
            items.map((video, index) => ({
              playlist_id: id,
              video_id: video.id,
              title: video.title,
              channel: video.channel,
              thumbnail: video.thumbnail,
              duration: video.duration ?? null,
              position: index,
            })),
            { onConflict: "playlist_id,video_id" },
          );
        if (upsertError) {
          setPlaylists(previous);
          setError(upsertError.message);
          throw new Error(upsertError.message);
        }
      }
    },
    [],
  );

  const saveToPlaylist = useCallback(
    async (playlistId: string, video: Video) => {
      if (!supabase) throw new Error("Supabase is not configured");
      const target = playlistsRef.current.find(
        (playlist) => playlist.id === playlistId,
      );
      if (!target) return;
      if (target.items.some((item) => item.id === video.id)) return;

      const previous = playlistsRef.current;
      const next = playlistsRef.current.map((playlist) =>
        playlist.id === playlistId
          ? { ...playlist, items: [...playlist.items, video] }
          : playlist,
      );
      setPlaylists(next);
      playlistsRef.current = next;

      const { error: insertError } = await supabase
        .from("playlist_items")
        .insert({
          playlist_id: playlistId,
          video_id: video.id,
          title: video.title,
          channel: video.channel,
          thumbnail: video.thumbnail,
          duration: video.duration ?? null,
          position: target.items.length,
        });
      if (insertError) {
        setPlaylists(previous);
        setError(insertError.message);
        throw new Error(insertError.message);
      }
    },
    [],
  );

  const setPlaylistPublic = useCallback(
    async (id: string, isPublic: boolean) => {
      if (!supabase) throw new Error("Supabase is not configured");
      const previous = playlistsRef.current;
      setPlaylists((current) =>
        current.map((playlist) =>
          playlist.id === id ? { ...playlist, isPublic } : playlist,
        ),
      );
      const { error: updateError } = await supabase
        .from("playlists")
        .update({ is_public: isPublic })
        .eq("id", id);
      if (updateError) {
        setPlaylists(previous);
        setError(updateError.message);
        throw new Error(updateError.message);
      }
    },
    [],
  );

  const uploadPlaylist = useCallback(
    async (playlist: Playlist) => {
      if (!supabase) throw new Error("Supabase is not configured");
      if (!user) throw new Error("Sign in to upload playlists");
      const { error: playlistError } = await supabase.from("playlists").upsert({
        id: playlist.id,
        name: playlist.name,
        owner_id: user.id,
      });
      if (playlistError) throw new Error(playlistError.message);

      if (playlist.items.length > 0) {
        const { error: itemsError } = await supabase
          .from("playlist_items")
          .upsert(
            playlist.items.map((video, index) => ({
              playlist_id: playlist.id,
              video_id: video.id,
              title: video.title,
              channel: video.channel,
              thumbnail: video.thumbnail,
              duration: video.duration ?? null,
              position: index,
            })),
            { onConflict: "playlist_id,video_id", ignoreDuplicates: true },
          );
        if (itemsError) throw new Error(itemsError.message);
      }

      setPlaylists((current) =>
        current.some((item) => item.id === playlist.id)
          ? current
          : [...current, playlist],
      );
    },
    [user],
  );

  return {
    playlists,
    loading,
    loaded,
    error,
    createPlaylist,
    deletePlaylist,
    saveToPlaylist,
    renamePlaylist,
    appendToPlaylist,
    replacePlaylistItems,
    setPlaylistPublic,
    uploadPlaylist,
    refresh: fetchPlaylists,
  };
}

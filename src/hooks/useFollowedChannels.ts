import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { isDemoMode } from "../api/youtube";
import { isSupabaseConfigured, supabase } from "../api/supabase";
import type { Channel } from "../lib/types";
import { useLocalStorage } from "./useLocalStorage";

export interface UseFollowedChannelsResult {
  channels: Channel[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  isFollowing: (channelId: string) => boolean;
  toggleFollow: (channel: Channel) => Promise<void>;
  migrateLocalToCloud: () => Promise<void>;
  refresh: () => Promise<void>;
}

interface FollowedChannelRow {
  channel_id: string;
  channel_title: string;
  channel_thumb: string;
}

function mapRowsToChannels(rows: FollowedChannelRow[]): Channel[] {
  return rows.map((row) => ({
    id: row.channel_id,
    title: row.channel_title,
    thumbnail: row.channel_thumb,
  }));
}

export function useFollowedChannels(
  user: User | null,
): UseFollowedChannelsResult {
  const [localChannels, setLocalChannels] = useLocalStorage<Channel[]>(
    "followedChannels",
    [],
  );
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cloudUser = !isDemoMode && isSupabaseConfigured && user ? user : null;

  const fetchChannels = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    const { data, error: fetchError } = await supabase
      .from("followed_channels")
      .select("channel_id, channel_title, channel_thumb, created_at")
      .order("created_at", { ascending: false });
    if (fetchError) {
      setError(fetchError.message);
      setLoading(false);
      setLoaded(true);
      return;
    }
    setChannels(mapRowsToChannels((data ?? []) as FollowedChannelRow[]));
    setLoading(false);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!cloudUser) {
      setChannels([]);
      setError(null);
      setLoading(false);
      setLoaded(true);
      return;
    }
    setLoading(true);
    setLoaded(false);
    void fetchChannels();
  }, [cloudUser, fetchChannels]);

  const activeChannels = cloudUser ? channels : localChannels;

  const isFollowing = useCallback(
    (channelId: string) =>
      activeChannels.some((channel) => channel.id === channelId),
    [activeChannels],
  );

  const toggleFollow = useCallback(
    async (channel: Channel) => {
      if (!cloudUser) {
        const exists = localChannels.some(
          (candidate) => candidate.id === channel.id,
        );
        setLocalChannels(
          exists
            ? localChannels.filter((candidate) => candidate.id !== channel.id)
            : [...localChannels, channel],
        );
        return;
      }
      if (!supabase) throw new Error("Supabase is not configured");

      const previous = channels;
      const exists = previous.some((candidate) => candidate.id === channel.id);
      setChannels(
        exists
          ? previous.filter((candidate) => candidate.id !== channel.id)
          : [...previous, channel],
      );

      const { error: writeError } = exists
        ? await supabase
            .from("followed_channels")
            .delete()
            .eq("user_id", cloudUser.id)
            .eq("channel_id", channel.id)
        : await supabase.from("followed_channels").insert({
            user_id: cloudUser.id,
            channel_id: channel.id,
            channel_title: channel.title,
            channel_thumb: channel.thumbnail,
          });
      if (writeError) {
        setChannels(previous);
        setError(writeError.message);
        throw new Error(writeError.message);
      }
    },
    [channels, cloudUser, localChannels, setLocalChannels],
  );

  const migrateLocalToCloud = useCallback(async () => {
    if (!supabase || !cloudUser) return;
    if (localChannels.length === 0) {
      setLocalChannels([]);
      return;
    }
    const rows = localChannels.map((channel) => ({
      user_id: cloudUser.id,
      channel_id: channel.id,
      channel_title: channel.title,
      channel_thumb: channel.thumbnail,
    }));
    const { error: insertError } = await supabase
      .from("followed_channels")
      .upsert(rows, {
        onConflict: "user_id,channel_id",
        ignoreDuplicates: true,
      });
    if (insertError) throw new Error(insertError.message);
    setLocalChannels([]);
  }, [cloudUser, localChannels, setLocalChannels]);

  return {
    channels: activeChannels,
    loading,
    loaded,
    error,
    isFollowing,
    toggleFollow,
    migrateLocalToCloud,
    refresh: fetchChannels,
  };
}

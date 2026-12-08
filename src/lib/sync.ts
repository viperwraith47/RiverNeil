import type { Playlist, PlaylistRow } from "./types";

export interface SyncPlan {
  /** Local playlists with no same-named cloud playlist — ready to upload. */
  toCreate: Playlist[];
  /** Cloud playlists plus the local-only ones that will be uploaded. */
  merged: Playlist[];
}

/**
 * Merges anonymous local playlists into a user's cloud playlists.
 * Cloud wins on name collisions; local-only playlists are carried over.
 */
export function mergeLocalIntoCloud(
  local: Playlist[],
  cloud: Playlist[],
): SyncPlan {
  const cloudNames = new Set(
    cloud.map((playlist) => playlist.name.toLowerCase()),
  );
  const toCreate = local.filter(
    (playlist) => !cloudNames.has(playlist.name.toLowerCase()),
  );
  return { toCreate, merged: [...cloud, ...toCreate] };
}

/** Maps Supabase rows (playlists + nested items) to the app's Playlist shape. */
export function mapRowsToPlaylists(rows: PlaylistRow[]): Playlist[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    createdAt: Date.parse(row.created_at) || Date.now(),
    isPublic: row.is_public,
    items: [...row.playlist_items]
      .sort(
        (a, b) =>
          a.position - b.position || a.added_at.localeCompare(b.added_at),
      )
      .map((item) => ({
        id: item.video_id,
        title: item.title,
        channel: item.channel,
        thumbnail: item.thumbnail,
        duration: item.duration ?? undefined,
      })),
  }));
}

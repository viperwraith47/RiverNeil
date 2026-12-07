export interface Video {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration?: number;
}

export type QueueMode = "off" | "all" | "one";

export interface PlayerSettings {
  shuffle: boolean;
  repeat: QueueMode;
}

export interface Playlist {
  id: string;
  name: string;
  createdAt: number;
  items: Video[];
}

export interface PlaylistItemRow {
  id: string;
  playlist_id: string;
  video_id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: number | null;
  position: number;
  added_at: string;
}

export interface PlaylistRow {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
  playlist_items: PlaylistItemRow[];
}

export interface QueueState {
  items: Video[];
  currentIndex: number;
}

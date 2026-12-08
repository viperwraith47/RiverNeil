export interface Video {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration?: number;
  channelId?: string;
}

export interface Channel {
  id: string;
  title: string;
  thumbnail: string;
  description?: string;
}

export interface SearchSuggestion {
  videos: Video[];
  channels: Channel[];
}

export interface BrowseRow {
  category: string;
  title: string;
  videos: Video[];
}

export type QueueMode = "off" | "all" | "one";

export interface PlayerSettings {
  shuffle: boolean;
  repeat: QueueMode;
  autoplay: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  createdAt: number;
  items: Video[];
  isPublic?: boolean;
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
  is_public: boolean;
  created_at: string;
  playlist_items: PlaylistItemRow[];
}

export interface QueueState {
  items: Video[];
  currentIndex: number;
}

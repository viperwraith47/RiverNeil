export interface Video {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration?: number;
}

export type QueueMode = 'off' | 'all' | 'one';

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

export interface QueueState {
  items: Video[];
  currentIndex: number;
}

import { BookmarkPlus, Play, Plus } from 'lucide-react';
import { formatDuration } from '../lib/format';
import type { Video } from '../lib/types';

interface VideoCardProps {
  video: Video;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}

export function VideoCard({ video, onPlay, onAddToQueue, onSaveToPlaylist }: VideoCardProps) {
  return (
    <div className="video-card glass">
      <button
        type="button"
        className="video-card__thumb"
        onClick={() => onPlay(video)}
        aria-label={`Play ${video.title}`}
      >
        <img src={video.thumbnail} alt="" loading="lazy" />
        <span className="video-card__play">
          <Play size={20} fill="currentColor" />
        </span>
        {video.duration !== undefined && (
          <span className="video-card__duration">{formatDuration(video.duration)}</span>
        )}
      </button>
      <div className="video-card__body">
        <p className="video-card__title" title={video.title}>
          {video.title}
        </p>
        <p className="video-card__channel">{video.channel}</p>
        <div className="video-card__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => onAddToQueue(video)}
            aria-label="Add to queue"
            title="Add to queue"
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onSaveToPlaylist(video)}
            aria-label="Save to playlist"
            title="Save to playlist"
          >
            <BookmarkPlus size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

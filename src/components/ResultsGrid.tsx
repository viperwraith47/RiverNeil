import { Loader2, Music2 } from 'lucide-react';
import { VideoCard } from './VideoCard';
import type { Video } from '../lib/types';

export interface SearchState {
  query: string;
  results: Video[];
  loading: boolean;
  error: string | null;
}

interface ResultsGridProps {
  search: SearchState;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}

export function ResultsGrid({ search, onPlay, onAddToQueue, onSaveToPlaylist }: ResultsGridProps) {
  if (search.loading) {
    return (
      <div className="state">
        <Loader2 size={28} className="spin" />
        <p>Searching…</p>
      </div>
    );
  }

  if (search.error) {
    return (
      <div className="state">
        <p className="state__error">{search.error}</p>
      </div>
    );
  }

  if (!search.query) {
    return (
      <div className="state">
        <Music2 size={28} />
        <p>Search for a song, artist, or mood to get started.</p>
      </div>
    );
  }

  if (search.results.length === 0) {
    return (
      <div className="state">
        <p>No results for “{search.query}”.</p>
      </div>
    );
  }

  return (
    <div className="results">
      <h2 className="results__heading">Results for “{search.query}”</h2>
      <div className="results__grid">
        {search.results.map((video) => (
          <VideoCard
            key={video.id}
            video={video}
            onPlay={onPlay}
            onAddToQueue={onAddToQueue}
            onSaveToPlaylist={onSaveToPlaylist}
          />
        ))}
      </div>
    </div>
  );
}

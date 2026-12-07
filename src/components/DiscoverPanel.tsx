import { Loader2, Sparkles } from "lucide-react";
import type { Video } from "../lib/types";
import { VideoCard } from "./VideoCard";

export interface DiscoverState {
  results: Video[];
  loading: boolean;
  error: string | null;
}

interface DiscoverPanelProps {
  discover: DiscoverState;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}

export function DiscoverPanel({
  discover,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
}: DiscoverPanelProps) {
  if (discover.loading) {
    return (
      <div className="state">
        <Loader2 size={28} className="spin" />
        <p>Loading trending music…</p>
      </div>
    );
  }

  if (discover.error) {
    return (
      <div className="state">
        <p className="state__error">{discover.error}</p>
      </div>
    );
  }

  if (discover.results.length === 0) {
    return (
      <div className="state">
        <Sparkles size={28} />
        <p>Nothing to discover right now — check back soon.</p>
      </div>
    );
  }

  return (
    <div className="results">
      <h2 className="results__heading">Trending now</h2>
      <div className="results__grid">
        {discover.results.map((video) => (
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

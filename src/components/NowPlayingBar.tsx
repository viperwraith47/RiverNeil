import {
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-react";
import type { CSSProperties } from "react";
import { formatDuration } from "../lib/format";
import type { PlayerStatus } from "../hooks/useYoutubePlayer";
import type { QueueMode, Video } from "../lib/types";
import { PlayingIndicator } from "./PlayingIndicator";

interface NowPlayingBarProps {
  video: Video | null;
  status: PlayerStatus;
  currentTime: number;
  duration: number;
  hasPrevious: boolean;
  hasNext: boolean;
  shuffle: boolean;
  repeat: QueueMode;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSeek: (seconds: number) => void;
  onVolume: (volume: number) => void;
  onOpenQueue: () => void;
}

export function NowPlayingBar({
  video,
  status,
  currentTime,
  duration,
  hasPrevious,
  hasNext,
  shuffle,
  repeat,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onVolume,
  onOpenQueue,
}: NowPlayingBarProps) {
  const isPlaying = status === "playing";
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <footer className="now-playing glass">
      <div className="now-playing__track">
        {video ? (
          <>
            <img className="now-playing__thumb" src={video.thumbnail} alt="" />
            <div className="now-playing__meta">
              <div className="now-playing__title-row">
                <p className="now-playing__title" title={video.title}>
                  {video.title}
                </p>
                {isPlaying && <PlayingIndicator />}
              </div>
              <p className="now-playing__channel">{video.channel}</p>
            </div>
          </>
        ) : (
          <p className="now-playing__empty">
            Nothing playing — search and pick a track.
          </p>
        )}
      </div>

      <div className="now-playing__center">
        <div className="now-playing__controls">
          <button
            type="button"
            className={`icon-btn ${shuffle ? "is-on" : ""}`}
            onClick={onToggleShuffle}
            disabled={!video}
            aria-label="Shuffle queue"
            aria-pressed={shuffle}
            title="Shuffle"
          >
            <Shuffle size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onPrevious}
            disabled={!video || !hasPrevious}
            aria-label="Previous track"
            title="Previous"
          >
            <SkipBack size={18} fill="currentColor" />
          </button>
          <button
            type="button"
            className="btn btn-round"
            onClick={onTogglePlay}
            disabled={!video}
            aria-label={isPlaying ? "Pause" : "Play"}
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause size={20} fill="currentColor" />
            ) : (
              <Play size={20} fill="currentColor" />
            )}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onNext}
            disabled={!video || !hasNext}
            aria-label="Next track"
            title="Next"
          >
            <SkipForward size={18} fill="currentColor" />
          </button>
          <button
            type="button"
            className={`icon-btn ${repeat !== "off" ? "is-on" : ""}`}
            onClick={onCycleRepeat}
            disabled={!video}
            aria-label={`Repeat: ${repeat}`}
            aria-pressed={repeat !== "off"}
            title={`Repeat: ${repeat}`}
          >
            {repeat === "one" ? <Repeat1 size={18} /> : <Repeat size={18} />}
          </button>
        </div>
        <div className="now-playing__progress">
          <span className="now-playing__time">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            className="range"
            min={0}
            max={Math.max(duration, 1)}
            step={1}
            value={Math.min(currentTime, duration)}
            onChange={(event) => onSeek(Number(event.target.value))}
            disabled={!video}
            aria-label="Seek"
            style={{ "--progress": `${progress}%` } as CSSProperties}
          />
          <span className="now-playing__time">
            {formatDuration(duration || undefined)}
          </span>
        </div>
      </div>

      <div className="now-playing__right">
        <Volume2
          size={16}
          className="now-playing__volume-icon"
          aria-hidden="true"
        />
        <input
          type="range"
          className="range range--volume"
          min={0}
          max={100}
          step={1}
          defaultValue={80}
          onChange={(event) => onVolume(Number(event.target.value))}
          aria-label="Volume"
        />
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onOpenQueue}
          aria-label="Open queue"
        >
          Queue
        </button>
      </div>
    </footer>
  );
}

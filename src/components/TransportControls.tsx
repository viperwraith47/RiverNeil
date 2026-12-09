import {
  Pause,
  PlayArrow,
  Repeat,
  RepeatOne,
  Shuffle,
  SkipNext,
  SkipPrevious,
} from "@mui/icons-material";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import type { PlayerStatus } from "../hooks/useYoutubePlayer";
import type { QueueMode } from "../lib/types";

interface TransportControlsProps {
  status: PlayerStatus;
  disabled: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  shuffle: boolean;
  repeat: QueueMode;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

export function TransportControls({
  status,
  disabled,
  hasPrevious,
  hasNext,
  shuffle,
  repeat,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
}: TransportControlsProps) {
  const isPlaying = status === "playing";

  return (
    <>
      <IconButton
        size="small"
        onClick={onToggleShuffle}
        disabled={disabled}
        aria-pressed={shuffle}
        color={shuffle ? "primary" : "default"}
        aria-label="Shuffle queue"
      >
        <Shuffle fontSize="small" />
      </IconButton>
      <IconButton
        onClick={onPrevious}
        disabled={disabled || !hasPrevious}
        aria-label="Previous track"
      >
        <SkipPrevious />
      </IconButton>
      <IconButton
        onClick={onTogglePlay}
        disabled={disabled}
        aria-label={isPlaying ? "Pause" : "Play"}
        sx={{
          width: 44,
          height: 44,
          bgcolor: "text.primary",
          color: "background.default",
          "&:hover": {
            bgcolor: "text.primary",
            filter: "brightness(0.94)",
          },
          "&.Mui-disabled": {
            bgcolor: "action.disabledBackground",
            color: "text.disabled",
          },
        }}
      >
        {status === "buffering" ? (
          <CircularProgress size={16} thickness={5} />
        ) : isPlaying ? (
          <Pause fontSize="medium" />
        ) : (
          <PlayArrow fontSize="medium" />
        )}
      </IconButton>
      <IconButton
        onClick={onNext}
        disabled={disabled || !hasNext}
        aria-label="Next track"
      >
        <SkipNext />
      </IconButton>
      <IconButton
        size="small"
        onClick={onCycleRepeat}
        disabled={disabled}
        aria-pressed={repeat !== "off"}
        color={repeat !== "off" ? "primary" : "default"}
        aria-label={`Repeat: ${repeat}`}
      >
        {repeat === "one" ? (
          <RepeatOne fontSize="small" />
        ) : (
          <Repeat fontSize="small" />
        )}
      </IconButton>
    </>
  );
}

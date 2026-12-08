import {
  Devices,
  FavoriteBorder,
  QueueMusic,
  VolumeUp,
} from "@mui/icons-material";
import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Slider from "@mui/material/Slider";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { PlayerStatus } from "../hooks/useYoutubePlayer";
import { formatDuration } from "../lib/format";
import type { QueueMode, Video } from "../lib/types";
import { HeartButton } from "./HeartButton";
import { PlayingIndicator } from "./PlayingIndicator";
import { TransportControls } from "./TransportControls";

interface NowPlayingBarProps {
  video: Video | null;
  status: PlayerStatus;
  currentTime: number;
  duration: number;
  volume: number;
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
  onOpenNowPlaying: () => void;
  onToggleLike?: (video: Video) => void;
  liked?: boolean;
}

export function NowPlayingBar({
  video,
  status,
  currentTime,
  duration,
  volume,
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
  onOpenNowPlaying,
  onToggleLike,
  liked = false,
}: NowPlayingBarProps) {
  const isPlaying = status === "playing";

  return (
    <AppBar
      position="fixed"
      sx={{
        top: "auto",
        bottom: 0,
        bgcolor: "background.paper",
        borderTop: 1,
        borderColor: "divider",
      }}
    >
      <Toolbar
        sx={{
          minHeight: 88,
          px: { xs: 2, md: 3 },
          gap: 2,
          display: "flex",
          alignItems: "center",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            width: { xs: "38%", md: "28%" },
            minWidth: 0,
          }}
        >
          {video ? (
            <>
              <IconButton
                onClick={onOpenNowPlaying}
                aria-label="Open now playing"
                sx={{ p: 0 }}
              >
                <Avatar
                  src={video.thumbnail}
                  alt=""
                  variant="rounded"
                  sx={{ width: 56, height: 56, borderRadius: 1 }}
                />
              </IconButton>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                  <Typography
                    variant="body2"
                    noWrap
                    title={video.title}
                    sx={{ maxWidth: 200 }}
                  >
                    {video.title}
                  </Typography>
                  {onToggleLike && (
                    <HeartButton
                      video={video}
                      liked={liked}
                      onToggle={onToggleLike}
                    />
                  )}
                  {isPlaying && <PlayingIndicator />}
                </Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  noWrap
                  component="div"
                >
                  {video.channel}
                </Typography>
              </Box>
              <Tooltip title="Liked Songs coming with F12">
                <IconButton size="small" aria-label="Add to Liked Songs">
                  <FavoriteBorder fontSize="small" />
                </IconButton>
              </Tooltip>
            </>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Nothing playing — search and pick a track.
            </Typography>
          )}
        </Box>

        <Box
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 0.25,
            minWidth: 0,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <TransportControls
              status={status}
              disabled={!video}
              hasPrevious={hasPrevious}
              hasNext={hasNext}
              shuffle={shuffle}
              repeat={repeat}
              onTogglePlay={onTogglePlay}
              onPrevious={onPrevious}
              onNext={onNext}
              onToggleShuffle={onToggleShuffle}
              onCycleRepeat={onCycleRepeat}
            />
          </Box>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              width: "100%",
              maxWidth: 560,
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ minWidth: 36, textAlign: "right" }}
            >
              {formatDuration(currentTime)}
            </Typography>
            <Slider
              size="small"
              min={0}
              max={Math.max(duration, 1)}
              step={1}
              value={Math.min(currentTime, duration)}
              onChange={(_, value) => onSeek(value as number)}
              disabled={!video}
              aria-label="Seek"
            />
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ minWidth: 36 }}
            >
              {formatDuration(duration || undefined)}
            </Typography>
          </Box>
        </Box>

        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            width: { xs: "22%", md: "28%" },
            justifyContent: "flex-end",
            minWidth: 0,
          }}
        >
          <VolumeUp fontSize="small" />
          <Slider
            size="small"
            value={volume}
            min={0}
            max={100}
            step={1}
            onChange={(_, value) => onVolume(value as number)}
            aria-label="Volume"
            sx={{ width: 100, display: { xs: "none", sm: "block" } }}
          />
          <Tooltip title="Connect a device (coming soon)">
            <span>
              <IconButton size="small" disabled aria-label="Connect device">
                <Devices fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <IconButton onClick={onOpenQueue} aria-label="Open queue">
            <QueueMusic />
          </IconButton>
        </Box>
      </Toolbar>
    </AppBar>
  );
}

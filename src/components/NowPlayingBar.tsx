import {
  ExpandLess,
  Pause,
  PlayArrow,
  QueueMusic,
  VolumeUp,
} from "@mui/icons-material";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Slider from "@mui/material/Slider";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { PlayerStatus } from "../hooks/useYoutubePlayer";
import { useLocalStorage } from "../hooks/useLocalStorage";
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
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [sidebarCollapsed] = useLocalStorage<boolean>("sidebar-collapsed", false);
  const playerLeft = { xs: 0, sm: sidebarCollapsed ? 92 : 252 };
  const isPlaying = status === "playing";
  const progress =
    duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;

  if (isMobile) {
    return (
      <Box
        sx={{
          position: "fixed",
          bottom: "calc(56px + env(safe-area-inset-bottom))",
          left: 0,
          right: 0,
          height: 64,
          zIndex: 1100,
          bgcolor: "background.paper",
          borderTop: 1,
          borderColor: "divider",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            top: 0,
            left: 0,
            height: 2,
            width: `${progress}%`,
            bgcolor: "primary.main",
            transition: "width 200ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            height: "100%",
            px: 2,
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
                  sx={{ width: 40, height: 40, borderRadius: 1 }}
                />
              </IconButton>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" noWrap title={video.title}>
                  {video.title}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  noWrap
                  component="div"
                >
                  {video.channel}
                </Typography>
              </Box>
            </>
          ) : (
            <Typography
              variant="body2"
              color="text.secondary"
              noWrap
              sx={{ flex: 1, minWidth: 0 }}
            >
              Nothing playing — search and pick a track.
            </Typography>
          )}
          <IconButton
            onClick={onTogglePlay}
            disabled={!video}
            aria-label={isPlaying ? "Pause" : "Play"}
            sx={{
              width: 40,
              height: 40,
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
            onClick={onOpenNowPlaying}
            aria-label="Expand now playing"
          >
            <ExpandLess />
          </IconButton>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        position: "fixed",
        bottom: { xs: 0, sm: 16 },
        left: playerLeft,
        right: { xs: 0, sm: 16 },
        zIndex: 1100,
        bgcolor: {
          xs: "background.paper",
          sm: "rgba(28, 26, 24, 0.92)",
        },
        backdropFilter: { sm: "blur(16px)" },
        WebkitBackdropFilter: { sm: "blur(16px)" },
        borderTop: { xs: 1, sm: 0 },
        border: { sm: 1 },
        borderColor: "divider",
        borderRadius: { sm: 3 },
        boxShadow: { sm: "0 16px 40px rgba(0, 0, 0, 0.5)" },
        overflow: "hidden",
      }}
    >
      <Toolbar
        sx={{
          minHeight: 88,
          px: { xs: 2, sm: 3, md: 4 },
          gap: { xs: 2, sm: 2.5 },
          display: "flex",
          alignItems: "center",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            width: { xs: "38%", md: "26%" },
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
          <Box
            sx={{ display: "flex", alignItems: "center", gap: { xs: 0.5, sm: 0.75 } }}
          >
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
            width: { xs: "22%", md: "26%" },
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
          <IconButton onClick={onOpenQueue} aria-label="Open queue">
            <QueueMusic />
          </IconButton>
        </Box>
      </Toolbar>
    </Box>
  );
}

import { Close, QueueMusic, VolumeUp } from "@mui/icons-material";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useState } from "react";
import { useArtworkColor, withAlpha } from "../hooks/useArtworkColor";
import type { PlayerStatus } from "../hooks/useYoutubePlayer";
import { formatDuration } from "../lib/format";
import type { QueueMode, QueueState, Video } from "../lib/types";
import { QueueList } from "./QueueList";
import { TransportControls } from "./TransportControls";
import { UpNext } from "./UpNext";

interface NowPlayingDialogProps {
  open: boolean;
  onClose: () => void;
  video: Video | null;
  status: PlayerStatus;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: QueueMode;
  queue: QueueState;
  onTogglePlay: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSeek: (seconds: number) => void;
  onVolume: (volume: number) => void;
  onOpenQueue: () => void;
  onJumpTo: (index: number) => void;
  onRemove: (index: number) => void;
  onReorder: (from: number, to: number) => void;
  onPlayNext: (index: number) => void;
  onMoveToTop: (index: number) => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
  relatedVideos: Video[];
  relatedLoading: boolean;
  autoplay: boolean;
  onToggleAutoplay: () => void;
  onPlayNextVideo: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
}

export function NowPlayingDialog({
  open,
  onClose,
  video,
  status,
  currentTime,
  duration,
  volume,
  shuffle,
  repeat,
  queue,
  onTogglePlay,
  onPrevious,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onSeek,
  onVolume,
  onOpenQueue,
  onJumpTo,
  onRemove,
  onReorder,
  onPlayNext,
  onMoveToTop,
  onToggleLike,
  isLiked,
  relatedVideos,
  relatedLoading,
  autoplay,
  onToggleAutoplay,
  onPlayNextVideo,
  onAddToQueue,
}: NowPlayingDialogProps) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const artworkColor = useArtworkColor(video?.thumbnail ?? null);
  const [tab, setTab] = useState(0);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={fullScreen}
      maxWidth="md"
      fullWidth
    >
      <DialogContent
        sx={{
          bgcolor: "background.default",
          backgroundImage: `radial-gradient(circle at 50% 0%, ${withAlpha(
            artworkColor,
            0.22,
          )}, transparent 65%)`,
          px: { xs: 2, sm: 4 },
          py: { xs: 2, sm: 3 },
          position: "relative",
          overflow: "hidden",
        }}
      >
        {video && (
          <Box
            component="img"
            src={video.thumbnail}
            alt=""
            aria-hidden="true"
            sx={{
              position: "absolute",
              inset: -64,
              width: "calc(100% + 128px)",
              height: "calc(100% + 128px)",
              objectFit: "cover",
              filter: "blur(64px)",
              opacity: 0.32,
              zIndex: 0,
            }}
          />
        )}
        <Box
          sx={{
            display: "flex",
            justifyContent: "flex-end",
            position: "relative",
            zIndex: 1,
          }}
        >
          <IconButton onClick={onClose} aria-label="Close now playing">
            <Close />
          </IconButton>
        </Box>

        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            gap: { xs: 3, sm: 5 },
            alignItems: "center",
            position: "relative",
            zIndex: 1,
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 1.5,
              flexShrink: 0,
            }}
          >
            {video ? (
              <>
                <Avatar
                  src={video.thumbnail}
                  alt=""
                  variant="rounded"
                  sx={{
                    width: { xs: 200, sm: 260 },
                    height: { xs: 200, sm: 260 },
                    borderRadius: 3,
                  }}
                />
                <Box sx={{ textAlign: "center", maxWidth: 280 }}>
                  <Typography variant="h5" noWrap title={video.title}>
                    {video.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {video.channel}
                  </Typography>
                </Box>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Nothing playing right now.
              </Typography>
            )}
          </Box>

          <Box sx={{ flex: 1, width: "100%", minWidth: 0 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                width: "100%",
              }}
            >
              <Typography variant="caption" color="text.secondary">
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
              <Typography variant="caption" color="text.secondary">
                {formatDuration(duration || undefined)}
              </Typography>
            </Box>

            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 0.5,
                my: 1,
              }}
            >
              <TransportControls
                status={status}
                disabled={!video}
                hasPrevious={queue.currentIndex > 0}
                hasNext={
                  queue.currentIndex >= 0 &&
                  queue.currentIndex < queue.items.length - 1
                }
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
                justifyContent: "center",
                my: 1,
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
                sx={{ width: 180 }}
              />
              <Button
                size="small"
                startIcon={<QueueMusic />}
                onClick={onOpenQueue}
              >
                Open queue
              </Button>
            </Box>

            <Tabs
              value={tab}
              onChange={(_, next) => setTab(next)}
              centered
              sx={{ my: 1 }}
            >
              <Tab label="Queue" />
              <Tab label="Up next" />
            </Tabs>

            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                mb: 1,
              }}
            >
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={autoplay}
                    onChange={onToggleAutoplay}
                  />
                }
                label="Autoplay similar songs"
              />
            </Box>

            {tab === 0 ? (
              <Box
                sx={{
                  maxHeight: 240,
                  overflowY: "auto",
                  borderTop: 1,
                  borderColor: "divider",
                }}
              >
                {queue.items.length === 0 ? (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ py: 3, textAlign: "center" }}
                  >
                    The queue is empty.
                  </Typography>
                ) : (
                  <QueueList
                    queue={queue}
                    onJumpTo={onJumpTo}
                    onRemove={onRemove}
                    onReorder={onReorder}
                    onPlayNext={onPlayNext}
                    onMoveToTop={onMoveToTop}
                    onToggleLike={onToggleLike}
                    isLiked={isLiked}
                  />
                )}
              </Box>
            ) : (
              <Box
                sx={{
                  maxHeight: 240,
                  overflowY: "auto",
                  borderTop: 1,
                  borderColor: "divider",
                }}
              >
                <UpNext
                  videos={relatedVideos}
                  loading={relatedLoading}
                  onPlayNext={onPlayNextVideo}
                  onAddToQueue={onAddToQueue}
                />
              </Box>
            )}
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}

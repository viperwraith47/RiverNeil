import { useState } from "react";
import {
  Box,
  Card,
  CardContent,
  CardMedia,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import BookmarkAddRounded from "@mui/icons-material/BookmarkAddRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import QueueMusicRounded from "@mui/icons-material/QueueMusicRounded";
import { useNavigate } from "react-router-dom";
import { formatDuration } from "../lib/format";
import type { Video } from "../lib/types";
import { HeartButton } from "./HeartButton";

interface VideoCardProps {
  video: Video;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
  onToggleLike?: (video: Video) => void;
  liked?: boolean;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function VideoCard({
  video,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
  onToggleLike,
  liked = false,
}: VideoCardProps) {
  const [hovered, setHovered] = useState(false);
  const isTouch = useMediaQuery("(hover: none)");
  const showPlayControl = isTouch || hovered;
  const navigate = useNavigate();
  const mediaScale = hovered && !isTouch ? 1.03 : 1;

  const channelLabel = (
    <Typography
      variant="caption"
      color="text.secondary"
      title={video.channel}
      noWrap
      sx={{ display: "block", mt: 0.25 }}
    >
      {truncate(video.channel, 18)}
    </Typography>
  );

  return (
    <Card
      data-testid="video-card"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={() => setHovered(false)}
      sx={{
        position: "relative",
        overflow: "hidden",
        borderRadius: "14px",
      }}
    >
      <Box sx={{ position: "relative" }}>
        <CardMedia
          component="img"
          image={video.thumbnail}
          alt=""
          loading="lazy"
          sx={{
            aspectRatio: "16 / 9",
            objectFit: "cover",
            bgcolor: "action.hover",
            transition: "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)",
            transform: `scale(${mediaScale})`,
          }}
        />
        <Box
          data-testid="video-card-play-overlay"
          sx={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: "rgba(0, 0, 0, 0.35)",
            transition: "opacity 200ms cubic-bezier(0.4, 0, 0.2, 1)",
          }}
          style={{ opacity: showPlayControl ? 1 : 0 }}
        >
          <IconButton
            aria-label={`Play ${video.title}`}
            onClick={() => onPlay(video)}
            sx={{
              width: 48,
              height: 48,
              bgcolor: "#EFE9DE",
              color: "#11100E",
              "&:hover": {
                bgcolor: "#EFE9DE",
                filter: "brightness(0.94)",
              },
              "&:active": {
                transform: "scale(0.94)",
              },
            }}
          >
            <PlayArrowRounded />
          </IconButton>
        </Box>
        {typeof video.duration === "number" && video.duration > 0 && (
          <Chip
            label={formatDuration(video.duration)}
            size="small"
            sx={{
              position: "absolute",
              right: 8,
              bottom: 8,
              height: 22,
              fontSize: 11,
              fontWeight: 600,
              borderRadius: "6px",
              bgcolor: "rgba(0, 0, 0, 0.78)",
              color: "#fff",
            }}
          />
        )}
      </Box>
      <CardContent sx={{ px: 2, pt: 1.5, pb: 1 }}>
        <Tooltip title={video.title}>
          <Typography
            variant="body2"
            sx={{
              fontWeight: 600,
              minHeight: "2.6em",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {video.title}
          </Typography>
        </Tooltip>
        {video.channelId ? (
          <Box
            component="span"
            role="link"
            tabIndex={0}
            aria-label={`Open ${video.channel} artist page`}
            onClick={() => navigate(`/artist/${video.channelId}`)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                navigate(`/artist/${video.channelId}`);
              }
            }}
            sx={{
              display: "block",
              cursor: "pointer",
              "&:hover": { textDecoration: "underline" },
            }}
          >
            {channelLabel}
          </Box>
        ) : (
          channelLabel
        )}
        <Stack
          direction="row"
          spacing={0.5}
          sx={{
            mt: 0.5,
            ml: -0.5,
            "& .MuiIconButton-root": {
              borderRadius: "6px",
              "&:hover": {
                bgcolor: "action.hover",
              },
            },
          }}
        >
          {onToggleLike && (
            <HeartButton video={video} liked={liked} onToggle={onToggleLike} />
          )}
          <Tooltip title="Add to queue">
            <IconButton
              size="small"
              aria-label="Add to queue"
              onClick={() => onAddToQueue(video)}
            >
              <QueueMusicRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Save to playlist">
            <IconButton
              size="small"
              aria-label="Save to playlist"
              onClick={() => onSaveToPlaylist(video)}
            >
              <BookmarkAddRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </CardContent>
    </Card>
  );
}

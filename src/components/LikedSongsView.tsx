import {
  BookmarkAddRounded,
  Favorite,
  PlayArrowRounded,
  QueueMusicRounded,
  ShuffleRounded,
} from "@mui/icons-material";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemAvatar from "@mui/material/ListItemAvatar";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { formatDuration } from "../lib/format";
import type { Video } from "../lib/types";
import { HeartButton } from "./HeartButton";

interface LikedSongsViewProps {
  videos: Video[];
  loading: boolean;
  error: string | null;
  onPlay: (videos: Video[], startIndex?: number) => void;
  onShuffle: (videos: Video[]) => void;
  onRemove: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}

function totalSeconds(videos: Video[]): number {
  return videos.reduce((total, video) => total + (video.duration ?? 0), 0);
}

export function LikedSongsView({
  videos,
  loading,
  error,
  onPlay,
  onShuffle,
  onRemove,
  onAddToQueue,
  onSaveToPlaylist,
}: LikedSongsViewProps) {
  if (loading) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <Typography variant="body2" color="error">
          {error}
        </Typography>
      </Box>
    );
  }

  if (videos.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 12 }}>
        <Avatar
          variant="rounded"
          sx={{
            width: 88,
            height: 88,
            bgcolor: "primary.main",
            color: "black",
            mx: "auto",
          }}
        >
          <Favorite />
        </Avatar>
        <Typography variant="h5" sx={{ mt: 2 }}>
          Liked Songs
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Heart any track to add it here.
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box
        data-testid="liked-header"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 3,
          mb: 4,
        }}
      >
        <Avatar
          variant="rounded"
          sx={{
            width: 112,
            height: 112,
            bgcolor: "primary.main",
            color: "black",
          }}
        >
          <Favorite sx={{ fontSize: 56 }} />
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h5">Liked Songs</Typography>
          <Typography variant="body2" color="text.secondary">
            {videos.length} {videos.length === 1 ? "song" : "songs"} ·{" "}
            {formatDuration(totalSeconds(videos))}
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button
              variant="contained"
              startIcon={<PlayArrowRounded />}
              onClick={() => onPlay(videos)}
              sx={{
                bgcolor: "text.primary",
                color: "background.default",
                "&:hover": {
                  bgcolor: "text.primary",
                  color: "background.default",
                },
              }}
            >
              Play
            </Button>
            <Button
              variant="outlined"
              startIcon={<ShuffleRounded />}
              onClick={() => onShuffle(videos)}
            >
              Shuffle
            </Button>
          </Stack>
        </Box>
      </Box>

      <List dense>
        {videos.map((video, index) => (
          <ListItem
            key={video.id}
            sx={{
              gap: 1,
              borderRadius: 1,
              transition: "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1)",
              "&:hover": { bgcolor: "action.hover" },
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ width: 24, textAlign: "center", flexShrink: 0 }}
            >
              {index + 1}
            </Typography>
            <ListItemAvatar>
              <Avatar
                src={video.thumbnail}
                alt=""
                variant="rounded"
                sx={{ borderRadius: 1 }}
              />
            </ListItemAvatar>
            <ListItemText
              primary={video.title}
              secondary={video.channel}
              slotProps={{
                primary: { noWrap: true, variant: "body2" },
                secondary: { noWrap: true, variant: "caption" },
              }}
            />
            {typeof video.duration === "number" && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ flexShrink: 0 }}
              >
                {formatDuration(video.duration)}
              </Typography>
            )}
            <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
              <HeartButton video={video} liked onToggle={onRemove} />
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
          </ListItem>
        ))}
      </List>
    </Box>
  );
}

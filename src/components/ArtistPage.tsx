import { useCallback, useEffect, useState } from "react";
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  BookmarkAddRounded,
  PlayArrowRounded,
  QueueMusicRounded,
  ShuffleRounded,
} from "@mui/icons-material";
import { fetchChannel } from "../api/youtube";
import { formatDuration } from "../lib/format";
import type { Channel, Video } from "../lib/types";
import { FollowButton } from "./FollowButton";
import { HeartButton } from "./HeartButton";
import { VideoGrid } from "./VideoGrid";

interface ArtistPageProps {
  channelId: string;
  onPlay: (video: Video) => void;
  onPlayAll: (videos: Video[]) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
  onToggleFollow?: (channel: Channel) => void;
  isFollowing?: boolean;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
}

const TOP_TRACKS_COUNT = 5;
const ABOUT_PREVIEW_LENGTH = 160;

function shuffleCopy(videos: Video[]): Video[] {
  const copy = [...videos];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ArtistPage({
  channelId,
  onPlay,
  onPlayAll,
  onAddToQueue,
  onSaveToPlaylist,
  onToggleFollow,
  isFollowing,
  onToggleLike,
  isLiked,
}: ArtistPageProps) {
  const [channel, setChannel] = useState<Channel | null>(null);
  const [items, setItems] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchChannel(channelId);
      setChannel(data.channel);
      setItems(data.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load the channel.",
      );
    } finally {
      setLoading(false);
    }
  }, [channelId]);

  useEffect(() => {
    void load();
  }, [load]);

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
        <Button sx={{ mt: 2 }} onClick={() => void load()}>
          Retry
        </Button>
      </Box>
    );
  }

  if (!channel) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <Typography variant="body2" color="text.secondary">
          Channel not found.
        </Typography>
      </Box>
    );
  }

  const topTracks = items.slice(0, TOP_TRACKS_COUNT);
  const hasAbout = Boolean(channel.description);
  const showMoreToggle =
    hasAbout && (channel.description as string).length > ABOUT_PREVIEW_LENGTH;

  return (
    <Box>
      <Box
        data-testid="artist-header"
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          gap: 3,
          mb: 4,
          p: { xs: 2.5, sm: 4 },
          bgcolor: "surface",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 3,
        }}
      >
        <Avatar
          src={channel.thumbnail}
          alt=""
          variant="rounded"
          sx={{ width: 128, height: 128, borderRadius: 3 }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h5" noWrap>
            {channel.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            — followers
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button
              variant="contained"
              startIcon={<PlayArrowRounded />}
              disabled={items.length === 0}
              onClick={() => onPlayAll(items)}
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
              disabled={items.length === 0}
              onClick={() => onPlayAll(shuffleCopy(items))}
            >
              Shuffle
            </Button>
            {onToggleFollow && (
              <FollowButton
                channel={channel}
                followed={isFollowing ?? false}
                onToggle={onToggleFollow}
              />
            )}
            {!onToggleFollow && (
              <Button
                variant={following ? "outlined" : "contained"}
                onClick={() => setFollowing((current) => !current)}
              >
                {following ? "Following" : "Follow"}
              </Button>
            )}
          </Stack>
        </Box>
      </Box>

      {topTracks.length > 0 && (
        <Box data-testid="top-tracks" sx={{ mb: 4 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Top tracks
          </Typography>
          <List dense>
            {topTracks.map((video, index) => (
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
                    primary: {
                      noWrap: true,
                      variant: "body2",
                    },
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
                  <Tooltip title="Play">
                    <IconButton
                      size="small"
                      aria-label={`Play ${video.title}`}
                      onClick={() => onPlay(video)}
                    >
                      <PlayArrowRounded fontSize="small" />
                    </IconButton>
                  </Tooltip>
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
                  {onToggleLike && (
                    <HeartButton
                      video={video}
                      liked={isLiked?.(video.id) ?? false}
                      onToggle={onToggleLike}
                    />
                  )}
                </Stack>
              </ListItem>
            ))}
          </List>
        </Box>
      )}

      {items.length > 0 && (
        <Box data-testid="uploads" sx={{ mb: 4 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Uploads
          </Typography>
          <VideoGrid
            videos={items}
            onPlay={onPlay}
            onAddToQueue={onAddToQueue}
            onSaveToPlaylist={onSaveToPlaylist}
            onToggleLike={onToggleLike}
            isLiked={isLiked}
          />
        </Box>
      )}

      {hasAbout && (
        <Box>
          <Typography variant="h6" sx={{ mb: 1 }}>
            About
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {aboutOpen
              ? channel.description
              : `${(channel.description as string).slice(0, ABOUT_PREVIEW_LENGTH)}…`}
          </Typography>
          {showMoreToggle && (
            <Button
              size="small"
              sx={{ mt: 0.5 }}
              onClick={() => setAboutOpen((open) => !open)}
            >
              {aboutOpen ? "Show less" : "Show more"}
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
}

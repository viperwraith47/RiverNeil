import Box from "@mui/material/Box";
import Avatar from "@mui/material/Avatar";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemAvatar from "@mui/material/ListItemAvatar";
import ListItemText from "@mui/material/ListItemText";
import Skeleton from "@mui/material/Skeleton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import PlaylistPlayRounded from "@mui/icons-material/PlaylistPlayRounded";
import QueueMusicRounded from "@mui/icons-material/QueueMusicRounded";
import type { Video } from "../lib/types";

interface UpNextProps {
  videos: Video[];
  loading?: boolean;
  onPlayNext: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
}

export function UpNext({
  videos,
  loading = false,
  onPlayNext,
  onAddToQueue,
}: UpNextProps) {
  if (loading) {
    return (
      <List dense sx={{ py: 0 }}>
        {[0, 1, 2].map((index) => (
          <ListItem key={index} sx={{ px: 1 }}>
            <ListItemAvatar>
              <Skeleton variant="rounded" width={40} height={40} />
            </ListItemAvatar>
            <Box sx={{ flex: 1 }}>
              <Skeleton width="70%" height={16} />
              <Skeleton width="45%" height={12} />
            </Box>
          </ListItem>
        ))}
      </List>
    );
  }

  if (videos.length === 0) {
    return (
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ py: 3, textAlign: "center" }}
      >
        No related videos right now.
      </Typography>
    );
  }

  return (
    <List dense sx={{ py: 0 }}>
      {videos.map((video) => (
        <ListItem
          key={video.id}
          sx={{
            px: 1,
            borderRadius: 1.5,
            transition:
              "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1)",
            "&:hover": {
              bgcolor: "action.hover",
            },
          }}
        >
          <ListItemAvatar>
            <Avatar
              src={video.thumbnail}
              alt=""
              variant="rounded"
              sx={{ width: 40, height: 40 }}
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
          <Tooltip title="Play next">
            <IconButton
              size="small"
              aria-label={`Play next ${video.title}`}
              onClick={() => onPlayNext(video)}
            >
              <PlaylistPlayRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Add to queue">
            <IconButton
              size="small"
              aria-label={`Add to queue ${video.title}`}
              onClick={() => onAddToQueue(video)}
            >
              <QueueMusicRounded fontSize="small" />
            </IconButton>
          </Tooltip>
        </ListItem>
      ))}
    </List>
  );
}

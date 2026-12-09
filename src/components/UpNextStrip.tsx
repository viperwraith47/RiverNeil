import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import PlaylistPlayRounded from "@mui/icons-material/PlaylistPlayRounded";
import QueueMusicRounded from "@mui/icons-material/QueueMusicRounded";
import { useLocalStorage } from "../hooks/useLocalStorage";
import type { Video } from "../lib/types";

interface UpNextStripProps {
  videos: Video[];
  onPlayNext: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
}

export function UpNextStrip({
  videos,
  onPlayNext,
  onAddToQueue,
}: UpNextStripProps) {
  const [sidebarCollapsed] = useLocalStorage<boolean>("sidebar-collapsed", false);
  const stripLeft = { sm: sidebarCollapsed ? 92 : 252 };
  if (videos.length === 0) return null;

  return (
    <Box
      sx={{
        position: "fixed",
        bottom: { sm: 116 },
        left: stripLeft,
        right: { sm: 16 },
        display: { xs: "none", md: "flex" },
        alignItems: "center",
        gap: 1.5,
        px: 3,
        py: 1,
        bgcolor: "background.paper",
        borderTop: 1,
        borderColor: "divider",
        overflowX: "auto",
      }}
      data-testid="up-next-strip"
    >
      <Typography
        variant="overline"
        color="text.secondary"
        sx={{ flexShrink: 0 }}
      >
        Up next
      </Typography>
      {videos.map((video) => (
        <Box
          key={video.id}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            flexShrink: 0,
            borderRadius: 2,
            maxWidth: 220,
            transition:
              "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1)",
            "&:hover": {
              bgcolor: "action.hover",
            },
          }}
        >
          <Avatar
            src={video.thumbnail}
            alt=""
            variant="rounded"
            sx={{ width: 40, height: 40 }}
          />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="caption"
              noWrap
              sx={{ display: "block", fontWeight: 600 }}
              title={video.title}
            >
              {video.title}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ display: "block" }}
            >
              {video.channel}
            </Typography>
          </Box>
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
        </Box>
      ))}
    </Box>
  );
}

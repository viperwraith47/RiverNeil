import { Close, QueueMusic } from "@mui/icons-material";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import type { QueueState, Video } from "../lib/types";
import { QueueList } from "./QueueList";

interface QueueDrawerProps {
  open: boolean;
  queue: QueueState;
  onClose: () => void;
  onJumpTo: (index: number) => void;
  onRemove: (index: number) => void;
  onClear: () => void;
  onReorder: (from: number, to: number) => void;
  onPlayNext: (index: number) => void;
  onMoveToTop: (index: number) => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
}

export function QueueDrawer({
  open,
  queue,
  onClose,
  onJumpTo,
  onRemove,
  onClear,
  onReorder,
  onPlayNext,
  onMoveToTop,
  onToggleLike,
  isLiked,
}: QueueDrawerProps) {
  return (
    <Drawer open={open} onClose={onClose} anchor="right">
      <Box
        sx={{
          width: { xs: "100vw", sm: 380 },
          height: "100%",
          display: "flex",
          flexDirection: "column",
          bgcolor: "background.paper",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: 2,
            py: 1.5,
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          <Typography
            variant="h6"
            component="h2"
            sx={{ display: "flex", alignItems: "center", gap: 1 }}
          >
            <QueueMusic />
            Queue
          </Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {queue.items.length > 0 && (
              <Button size="small" onClick={onClear}>
                Clear
              </Button>
            )}
            <IconButton onClick={onClose} aria-label="Close queue">
              <Close />
            </IconButton>
          </Box>
        </Box>

        {queue.items.length === 0 ? (
          <Box
            sx={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              p: 3,
              textAlign: "center",
            }}
          >
            <QueueMusic fontSize="large" color="disabled" />
            <Typography variant="body2" color="text.secondary">
              Your queue is empty — add tracks from search results.
            </Typography>
          </Box>
        ) : (
          <Box sx={{ flex: 1, overflowY: "auto" }}>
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
          </Box>
        )}
      </Box>
    </Drawer>
  );
}

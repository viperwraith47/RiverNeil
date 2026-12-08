import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import type { Video } from "../lib/types";
import { VideoGrid } from "./VideoGrid";

export interface DiscoverState {
  results: Video[];
  loading: boolean;
  error: string | null;
}

interface DiscoverPanelProps {
  discover: DiscoverState;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
  onRetry?: () => void;
}

export function DiscoverPanel({
  discover,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
  onRetry,
}: DiscoverPanelProps) {
  if (discover.loading) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <CircularProgress size={32} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Loading trending music…
        </Typography>
      </Box>
    );
  }

  if (discover.error) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <Typography variant="body2" color="error">
          {discover.error}
        </Typography>
        {onRetry && (
          <Button variant="outlined" sx={{ mt: 2 }} onClick={onRetry}>
            Retry
          </Button>
        )}
      </Box>
    );
  }

  if (discover.results.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <AutoAwesomeRounded sx={{ fontSize: 40, color: "text.disabled" }} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Nothing to discover right now — check back soon.
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Typography variant="h6" sx={{ mb: 2 }}>
        Trending now
      </Typography>
      <VideoGrid
        videos={discover.results}
        onPlay={onPlay}
        onAddToQueue={onAddToQueue}
        onSaveToPlaylist={onSaveToPlaylist}
      />
    </>
  );
}

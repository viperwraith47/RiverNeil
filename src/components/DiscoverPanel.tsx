import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import CloudOffRounded from "@mui/icons-material/CloudOffRounded";
import Typography from "@mui/material/Typography";
import type { Video } from "../lib/types";
import { RecentlyPlayedRow } from "./RecentlyPlayedRow";
import { VideoCard } from "./VideoCard";

export interface DiscoverState {
  results: Video[];
  loading: boolean;
  error: string | null;
}

interface DiscoverPanelProps {
  discover: DiscoverState;
  recentVideos?: Video[];
  recentLoading?: boolean;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
  onRetry?: () => void;
}

export function DiscoverPanel({
  discover,
  recentVideos = [],
  recentLoading = false,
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
        <CloudOffRounded sx={{ fontSize: 40, color: "error.main" }} />
        <Typography variant="body2" color="error" sx={{ mt: 2 }}>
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
    <Box>
      {(recentVideos.length > 0 || recentLoading) && (
        <RecentlyPlayedRow
          videos={recentVideos}
          loading={recentLoading}
          onPlay={onPlay}
          onAddToQueue={onAddToQueue}
          onSaveToPlaylist={onSaveToPlaylist}
          title="For you"
          cardWidth={260}
        />
      )}

      <Box sx={{ mb: 3, mt: recentVideos.length > 0 ? 4 : 0 }}>
        <Typography variant="overline">Discover</Typography>
        <Typography
          variant="h5"
          component="h1"
          sx={{ fontWeight: 800, letterSpacing: "-0.02em" }}
        >
          Trending now
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Fresh finds from across YouTube.
        </Typography>
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(auto-fill, minmax(160px, 1fr))",
            sm: "repeat(auto-fill, minmax(220px, 1fr))",
          },
          gap: { xs: 1.5, sm: 2.5 },
        }}
      >
        {discover.results.map((video) => (
          <VideoCard
            key={video.id}
            video={video}
            onPlay={onPlay}
            onAddToQueue={onAddToQueue}
            onSaveToPlaylist={onSaveToPlaylist}
          />
        ))}
      </Box>
    </Box>
  );
}

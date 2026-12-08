import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import type { Video } from "../lib/types";
import { VideoCard } from "./VideoCard";

interface RecentlyPlayedRowProps {
  videos: Video[];
  loading: boolean;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}

function SkeletonCard() {
  return (
    <Box
      data-testid="recently-played-skeleton"
      sx={{ width: 200, flexShrink: 0 }}
    >
      <Skeleton variant="rounded" sx={{ aspectRatio: "16 / 9" }} />
      <Skeleton variant="text" sx={{ mt: 1 }} />
      <Skeleton variant="text" width="60%" />
    </Box>
  );
}

export function RecentlyPlayedRow({
  videos,
  loading,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
}: RecentlyPlayedRowProps) {
  if (!loading && videos.length === 0) return null;

  return (
    <Box sx={{ mb: 4 }}>
      <Typography variant="h6" sx={{ mb: 1 }}>
        Recently played
      </Typography>

      {loading ? (
        <Box
          sx={{
            display: "flex",
            gap: 2,
            overflowX: "auto",
            pb: 1,
          }}
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </Box>
      ) : (
        <Box
          data-testid="recently-played-row"
          sx={{
            display: "flex",
            gap: 2,
            overflowX: "auto",
            pb: 1,
          }}
        >
          {videos.map((video) => (
            <Box key={video.id} sx={{ width: 200, flexShrink: 0 }}>
              <VideoCard
                video={video}
                onPlay={onPlay}
                onAddToQueue={onAddToQueue}
                onSaveToPlaylist={onSaveToPlaylist}
              />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

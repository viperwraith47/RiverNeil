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
  title?: string;
  cardWidth?: number;
}

function SkeletonCardFixed({ width }: { width: number }) {
  return (
    <Box
      data-testid="recently-played-skeleton"
      sx={{ width, flexShrink: 0 }}
    >
      <Skeleton
        variant="rounded"
        sx={{ aspectRatio: "16 / 9", borderRadius: "14px" }}
      />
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
  title = "Recently played",
  cardWidth = 220,
}: RecentlyPlayedRowProps) {
  if (!loading && videos.length === 0) return null;

  return (
    <Box sx={{ mb: 4 }}>
      <Typography
        variant="h5"
        component="h2"
        sx={{ mb: 1.5, fontWeight: 800, letterSpacing: "-0.02em" }}
      >
        {title}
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
            <SkeletonCardFixed key={index} width={cardWidth} />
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
            <Box key={video.id} sx={{ width: cardWidth, flexShrink: 0 }}>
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

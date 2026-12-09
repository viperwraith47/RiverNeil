import Box from "@mui/material/Box";
import type { Video } from "../lib/types";
import { VideoCard } from "./VideoCard";

interface VideoGridProps {
  videos: Video[];
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
}

export function VideoGrid({
  videos,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
  onToggleLike,
  isLiked,
}: VideoGridProps) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(auto-fill, minmax(200px, 1fr))",
          sm: "repeat(auto-fill, minmax(210px, 1fr))",
        },
        gap: 2,
      }}
    >
      {videos.map((video) => (
        <VideoCard
          key={video.id}
          video={video}
          onPlay={onPlay}
          onAddToQueue={onAddToQueue}
          onSaveToPlaylist={onSaveToPlaylist}
          onToggleLike={onToggleLike}
          liked={isLiked?.(video.id) ?? false}
        />
      ))}
    </Box>
  );
}

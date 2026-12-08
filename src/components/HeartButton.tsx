import Favorite from "@mui/icons-material/Favorite";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import IconButton from "@mui/material/IconButton";
import type { Video } from "../lib/types";

interface HeartButtonProps {
  video: Video;
  liked: boolean;
  onToggle: (video: Video) => void;
  size?: "small" | "medium";
}

export function HeartButton({
  video,
  liked,
  onToggle,
  size = "small",
}: HeartButtonProps) {
  const label = liked ? `Unlike ${video.title}` : `Like ${video.title}`;
  return (
    <IconButton
      size={size}
      aria-label={label}
      onClick={() => onToggle(video)}
      sx={{ color: liked ? "primary.main" : "inherit" }}
    >
      {liked ? (
        <Favorite fontSize="small" />
      ) : (
        <FavoriteBorder fontSize="small" />
      )}
    </IconButton>
  );
}

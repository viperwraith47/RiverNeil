import { useEffect, useState } from "react";
import { fetchBrowse } from "../api/youtube";
import type { BrowseRow, Video } from "../lib/types";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import CloudOffRounded from "@mui/icons-material/CloudOffRounded";
import MusicOffRounded from "@mui/icons-material/MusicOffRounded";
import Typography from "@mui/material/Typography";
import { VideoGrid } from "./VideoGrid";

interface BrowseViewProps {
  category: string;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}

export function BrowseView({
  category,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
}: BrowseViewProps) {
  const [row, setRow] = useState<BrowseRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchBrowse(category)
      .then((next) => {
        if (cancelled) return;
        setRow(next);
        setLoading(false);
      })
      .catch((reason) => {
        if (cancelled) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "Browse failed. Try again.",
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category]);

  if (loading) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <CircularProgress size={32} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Loading…
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <CloudOffRounded sx={{ fontSize: 40, color: "error.main" }} />
        <Typography variant="body2" color="error" sx={{ mt: 2 }}>
          {error}
        </Typography>
      </Box>
    );
  }

  if (!row) return null;

  if (row.videos.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <MusicOffRounded sx={{ fontSize: 40, color: "text.disabled" }} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Nothing here yet.
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Typography variant="h6" sx={{ mb: 2 }}>
        {row.title}
      </Typography>
      <VideoGrid
        videos={row.videos}
        onPlay={onPlay}
        onAddToQueue={onAddToQueue}
        onSaveToPlaylist={onSaveToPlaylist}
      />
    </>
  );
}

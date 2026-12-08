import { useEffect, useState } from "react";
import { fetchBrowse } from "../api/youtube";
import type { BrowseRow, Video } from "../lib/types";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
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
        <Typography variant="body2" color="error">
          {error}
        </Typography>
      </Box>
    );
  }

  if (!row) return null;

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

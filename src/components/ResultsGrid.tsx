import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import MusicOffRounded from "@mui/icons-material/MusicOffRounded";
import SearchOffRounded from "@mui/icons-material/SearchOffRounded";
import Typography from "@mui/material/Typography";
import type { Video } from "../lib/types";
import { VideoGrid } from "./VideoGrid";

export interface SearchState {
  query: string;
  results: Video[];
  loading: boolean;
  error: string | null;
}

interface ResultsGridProps {
  search: SearchState;
  onPlay: (video: Video) => void;
  onAddToQueue: (video: Video) => void;
  onSaveToPlaylist: (video: Video) => void;
}

export function ResultsGrid({
  search,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
}: ResultsGridProps) {
  if (search.loading) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <CircularProgress size={32} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Searching…
        </Typography>
      </Box>
    );
  }

  if (search.error) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <Typography variant="body2" color="error">
          {search.error}
        </Typography>
      </Box>
    );
  }

  if (!search.query) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <SearchOffRounded sx={{ fontSize: 40, color: "text.disabled" }} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Search for a song, artist, or mood to get started.
        </Typography>
      </Box>
    );
  }

  if (search.results.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <MusicOffRounded sx={{ fontSize: 40, color: "text.disabled" }} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          No results for “{search.query}”.
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Typography variant="h6" sx={{ mb: 2 }}>
        Results for “{search.query}”
      </Typography>
      <VideoGrid
        videos={search.results}
        onPlay={onPlay}
        onAddToQueue={onAddToQueue}
        onSaveToPlaylist={onSaveToPlaylist}
      />
    </>
  );
}

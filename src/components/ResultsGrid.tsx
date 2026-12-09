import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import CloudOffRounded from "@mui/icons-material/CloudOffRounded";
import MusicOffRounded from "@mui/icons-material/MusicOffRounded";
import SearchOffRounded from "@mui/icons-material/SearchOffRounded";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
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

const FILTERS = [
  { id: "all", label: "All" },
  { id: "songs", label: "Songs" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

export function ResultsGrid({
  search,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
}: ResultsGridProps) {
  const [filter, setFilter] = useState<FilterId>("all");

  useEffect(() => {
    setFilter("all");
  }, [search.query]);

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
        <CloudOffRounded sx={{ fontSize: 40, color: "error.main" }} />
        <Typography variant="body2" color="error" sx={{ mt: 2 }}>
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

  const renderFilterContent = () => {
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
      <VideoGrid
        videos={search.results}
        onPlay={onPlay}
        onAddToQueue={onAddToQueue}
        onSaveToPlaylist={onSaveToPlaylist}
      />
    );
  };

  return (
    <>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
          mb: 3,
        }}
      >
        <Typography variant="h6">Results for “{search.query}”</Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={filter}
          onChange={(_, next: FilterId | null) => {
            if (next) setFilter(next);
          }}
          aria-label="Filter results"
        >
          {FILTERS.map((filterOption) => (
            <ToggleButton key={filterOption.id} value={filterOption.id}>
              {filterOption.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
      {renderFilterContent()}
    </>
  );
}

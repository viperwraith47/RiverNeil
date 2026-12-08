import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import MusicOffRounded from "@mui/icons-material/MusicOffRounded";
import SearchOffRounded from "@mui/icons-material/SearchOffRounded";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import type { Playlist, Video } from "../lib/types";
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
  playlists?: Playlist[];
  onOpenPlaylist?: (id: string) => void;
}

const FILTERS = [
  { id: "all", label: "All" },
  { id: "songs", label: "Songs" },
  { id: "artists", label: "Artists" },
  { id: "playlists", label: "Playlists" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

export function ResultsGrid({
  search,
  onPlay,
  onAddToQueue,
  onSaveToPlaylist,
  playlists = [],
  onOpenPlaylist,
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

  const matchedPlaylists = playlists.filter((playlist) =>
    playlist.name.toLowerCase().includes(search.query.toLowerCase()),
  );

  const renderFilterContent = () => {
    if (filter === "playlists") {
      if (matchedPlaylists.length === 0) {
        return (
          <Box sx={{ textAlign: "center", py: 10 }}>
            <MusicOffRounded sx={{ fontSize: 40, color: "text.disabled" }} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              No playlists match “{search.query}”.
            </Typography>
          </Box>
        );
      }
      return (
        <List>
          {matchedPlaylists.map((playlist) => (
            <ListItem key={playlist.id} disablePadding>
              <ListItemButton
                onClick={() => onOpenPlaylist?.(playlist.id)}
                disabled={!onOpenPlaylist}
              >
                <ListItemText
                  primary={playlist.name}
                  secondary={`${playlist.items.length} ${
                    playlist.items.length === 1 ? "track" : "tracks"
                  }`}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      );
    }

    if (filter === "artists") {
      return (
        <Box sx={{ textAlign: "center", py: 10 }}>
          <MusicOffRounded sx={{ fontSize: 40, color: "text.disabled" }} />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            No artists found for “{search.query}”.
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
          mb: 2,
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

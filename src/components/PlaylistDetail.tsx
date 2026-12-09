import { useEffect, useMemo, useRef, useState } from "react";
import {
  Add,
  Delete,
  Edit,
  MusicNote,
  PlayArrowRounded,
  ShuffleRounded,
} from "@mui/icons-material";
import Autocomplete from "@mui/material/Autocomplete";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { searchVideos } from "../api/youtube";
import { buildCollageUrl } from "../lib/collage";
import { formatDuration } from "../lib/format";
import type { Playlist, Video } from "../lib/types";
import { ShareButton } from "./ShareButton";
import { TrackList } from "./TrackList";

interface PlaylistDetailProps {
  playlist: Playlist | null;
  loading: boolean;
  isOwner: boolean;
  onPlay: (items: Video[], startIndex?: number) => void;
  onShuffle: (items: Video[]) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, name: string) => Promise<void>;
  onReorder: (id: string, from: number, to: number) => void;
  onRemove: (id: string, index: number) => void;
  onAddSongs: (id: string, videos: Video[]) => void;
  onRequestLogin: () => void;
  onTogglePublic?: (id: string, isPublic: boolean) => Promise<void>;
  searchFn?: (query: string) => Promise<Video[]>;
  onToggleLike?: (video: Video) => void;
  isLiked?: (videoId: string) => boolean;
  onAddToQueue?: (video: Video) => void;
  onSaveToPlaylist?: (video: Video) => void;
}

function totalDuration(videos: Video[]): number {
  return videos.reduce(
    (sum, video) =>
      sum + (typeof video.duration === "number" ? video.duration : 0),
    0,
  );
}

function shuffleCopy(videos: Video[]): Video[] {
  const copy = [...videos];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function PlaylistDetail({
  playlist,
  loading,
  isOwner,
  onPlay,
  onShuffle,
  onDelete,
  onRename,
  onReorder,
  onRemove,
  onAddSongs,
  onRequestLogin,
  onTogglePublic,
  searchFn = searchVideos,
  onToggleLike,
  isLiked,
  onAddToQueue,
  onSaveToPlaylist,
}: PlaylistDetailProps) {
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Video[]>([]);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!playlist) return;
    let active = true;
    void buildCollageUrl(playlist.id, playlist.items)
      .then((url) => {
        if (active) setCoverUrl(url);
      })
      .catch(() => {
        if (active) setCoverUrl(null);
      });
    return () => {
      active = false;
    };
  }, [playlist]);

  useEffect(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    debounceRef.current = window.setTimeout(() => {
      void searchFn(trimmed)
        .then(setSuggestions)
        .catch(() => setSuggestions([]));
    }, 300);
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [query, searchFn]);

  const total = useMemo(
    () => (playlist ? totalDuration(playlist.items) : 0),
    [playlist],
  );

  if (loading) {
    return (
      <Box sx={{ textAlign: "center", py: 10 }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  if (!playlist) {
    return (
      <Box sx={{ textAlign: "center", py: 12 }}>
        <Typography variant="h5">This playlist is private</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Log in to view your playlists.
        </Typography>
        <Button variant="contained" sx={{ mt: 3 }} onClick={onRequestLogin}>
          Log in
        </Button>
      </Box>
    );
  }

  const handleRenameSubmit = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== playlist.name) {
      void onRename(playlist.id, trimmed);
    }
    setEditing(false);
  };

  return (
    <Box>
      <Box
        data-testid="playlist-header"
        sx={{
          display: "flex",
          gap: 3,
          mb: 4,
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "flex-end" },
        }}
      >
        {coverUrl ? (
          <Avatar
            src={coverUrl}
            alt=""
            variant="rounded"
            sx={{ width: 160, height: 160, borderRadius: 3 }}
          />
        ) : (
          <Box
            sx={{
              width: 160,
              height: 160,
              borderRadius: 3,
              bgcolor: "action.hover",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MusicNote sx={{ fontSize: 64, color: "text.secondary" }} />
          </Box>
        )}

        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {editing ? (
              <TextField
                size="small"
                value={draftName}
                autoFocus
                onChange={(event) => setDraftName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") handleRenameSubmit();
                  if (event.key === "Escape") setEditing(false);
                }}
                onBlur={handleRenameSubmit}
                slotProps={{
                  htmlInput: { "aria-label": "Playlist name" },
                }}
                sx={{ maxWidth: 320 }}
              />
            ) : (
              <>
                <Typography variant="h4" noWrap>
                  {playlist.name}
                </Typography>
                {isOwner && (
                  <IconButton
                    size="small"
                    aria-label="Rename playlist"
                    onClick={() => {
                      setDraftName(playlist.name);
                      setEditing(true);
                    }}
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                )}
              </>
            )}
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {playlist.items.length}{" "}
            {playlist.items.length === 1 ? "song" : "songs"} ·{" "}
            {formatDuration(total)}
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button
              variant="contained"
              startIcon={<PlayArrowRounded />}
              disabled={playlist.items.length === 0}
              onClick={() => onPlay(playlist.items)}
              sx={{
                bgcolor: "text.primary",
                color: "background.default",
                "&:hover": {
                  bgcolor: "text.primary",
                  color: "background.default",
                },
              }}
            >
              Play
            </Button>
            <Button
              variant="outlined"
              startIcon={<ShuffleRounded />}
              disabled={playlist.items.length === 0}
              onClick={() => onShuffle(shuffleCopy(playlist.items))}
            >
              Shuffle
            </Button>
            <ShareButton
              url={`${window.location.origin}/playlist/${playlist.id}`}
              title={playlist.name}
            />
            {isOwner && onTogglePublic && (
              <Button
                variant={playlist.isPublic ? "contained" : "outlined"}
                onClick={() =>
                  void onTogglePublic(playlist.id, !playlist.isPublic)
                }
              >
                {playlist.isPublic ? "Public" : "Make public"}
              </Button>
            )}
            {isOwner && (
              <Button
                color="error"
                startIcon={<Delete />}
                onClick={() => onDelete(playlist.id)}
                sx={{ minWidth: 0 }}
              >
                Delete
              </Button>
            )}
          </Stack>
        </Box>
      </Box>

      {isOwner && (
        <Box sx={{ mb: 2 }}>
          <Button
            size="small"
            startIcon={<Add />}
            onClick={() => setAddOpen((open) => !open)}
          >
            Add songs
          </Button>
          <Collapse in={addOpen}>
            <Autocomplete
              freeSolo
              options={suggestions}
              getOptionLabel={(option) =>
                typeof option === "string" ? option : option.title
              }
              inputValue={query}
              onInputChange={(_event, value) => setQuery(value)}
              onChange={(_event, value) => {
                if (value && typeof value !== "string") {
                  onAddSongs(playlist.id, [value]);
                  setQuery("");
                  setSuggestions([]);
                }
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  size="small"
                  placeholder="Search songs to add"
                  sx={{ maxWidth: 420 }}
                />
              )}
              sx={{ maxWidth: 420 }}
            />
          </Collapse>
        </Box>
      )}

      {playlist.items.length > 0 ? (
        <TrackList
          videos={playlist.items}
          showIndex
          onPlay={(index) => onPlay(playlist.items, index)}
          onRemove={(index) => onRemove(playlist.id, index)}
          onReorder={(from, to) => onReorder(playlist.id, from, to)}
          onPlayNext={(index) =>
            onReorder(playlist.id, index, Math.max(0, index - 1))
          }
          onMoveToTop={(index) => onReorder(playlist.id, index, 0)}
          onToggleLike={onToggleLike}
          isLiked={isLiked}
          onAddToQueue={onAddToQueue}
          onSaveToPlaylist={onSaveToPlaylist}
        />
      ) : (
        <Box
          sx={{
            textAlign: "center",
            py: 8,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1,
          }}
        >
          <MusicNote sx={{ fontSize: 40, color: "text.disabled" }} />
          <Typography variant="body2" color="text.secondary">
            This playlist is empty {isOwner ? "— add some songs." : "."}
          </Typography>
        </Box>
      )}
    </Box>
  );
}

import { useState } from "react";
import type { FormEvent } from "react";
import AddRounded from "@mui/icons-material/AddRounded";
import CloudDoneRounded from "@mui/icons-material/CloudDoneRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import LibraryMusicRounded from "@mui/icons-material/LibraryMusicRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Playlist, Video } from "../lib/types";

interface PlaylistsPanelProps {
  playlists: Playlist[];
  onPlay: (items: Video[], startIndex?: number) => void;
  onDelete: (id: string) => void;
  onCreate: (name: string) => void;
  cloudSynced?: boolean;
  cloudError?: string | null;
  onRetrySync?: () => void;
}

export function PlaylistsPanel({
  playlists,
  onPlay,
  onDelete,
  onCreate,
  cloudSynced = false,
  cloudError = null,
  onRetrySync,
}: PlaylistsPanelProps) {
  const [name, setName] = useState("");
  const [createPending, setCreatePending] = useState(false);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setCreatePending(true);
    try {
      await onCreate(trimmed);
      setName("");
    } finally {
      setCreatePending(false);
    }
  };

  return (
    <Box>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{
          mb: 2.5,
          flexWrap: "wrap",
          alignItems: { xs: "stretch", sm: "center" },
          justifyContent: "space-between",
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Typography variant="h6">Playlists</Typography>
          {cloudSynced && (
            <Chip
              icon={<CloudDoneRounded />}
              label="Synced"
              size="small"
              variant="outlined"
              color="primary"
              title="Backed up to your account"
            />
          )}
        </Stack>
        <form onSubmit={handleCreate} style={{ display: "flex", gap: 8 }}>
          <TextField
            size="small"
            placeholder="New playlist name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            slotProps={{
              htmlInput: { "aria-label": "New playlist name" },
            }}
            sx={{ minWidth: { xs: 0, sm: 200 } }}
          />
          <Button
            type="submit"
            variant="contained"
            startIcon={<AddRounded />}
            disabled={!name.trim() || createPending}
          >
            Create
          </Button>
        </form>
      </Stack>

      {cloudError && (
        <Stack
          direction="row"
          spacing={1}
          role="alert"
          sx={{ mb: 2, alignItems: "center" }}
        >
          <Typography variant="body2" color="error">
            Cloud sync error: {cloudError}
          </Typography>
          {onRetrySync && (
            <Button
              size="small"
              variant="outlined"
              onClick={onRetrySync}
            >
              Retry
            </Button>
          )}
        </Stack>
      )}

      {playlists.length === 0 ? (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1.5,
            py: 8,
            textAlign: "center",
          }}
        >
          <LibraryMusicRounded
            sx={{ fontSize: 36, color: "text.disabled" }}
          />
          <Typography variant="body2" color="text.secondary">
            No playlists yet — save a track from search to build your first one.
          </Typography>
        </Box>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
            gap: 2,
          }}
        >
          {playlists.map((playlist) => (
            <Card
              key={playlist.id}
              sx={{
                borderRadius: 2,
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "2px",
                  height: 120,
                  bgcolor: "elevated",
                }}
              >
                {playlist.items.slice(0, 3).map((video) => (
                  <Box
                    key={video.id}
                    component="img"
                    src={video.thumbnail}
                    alt=""
                    sx={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ))}
                {playlist.items.length === 0 && (
                  <Box
                    sx={{
                      gridColumn: "1 / -1",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "text.disabled",
                    }}
                  >
                    <LibraryMusicRounded />
                  </Box>
                )}
              </Box>
              <Box
                sx={{
                  p: 2,
                  display: "flex",
                  flexDirection: "column",
                  gap: 0.5,
                  flex: 1,
                }}
              >
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 600 }}
                  noWrap
                  title={playlist.name}
                >
                  {playlist.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {playlist.items.length}{" "}
                  {playlist.items.length === 1 ? "track" : "tracks"}
                </Typography>
                <Stack
                  direction="row"
                  sx={{
                    mt: "auto",
                    pt: 1,
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PlayArrowRounded />}
                    disabled={playlist.items.length === 0}
                    onClick={() => onPlay(playlist.items)}
                  >
                    Play
                  </Button>
                  <IconButton
                    size="small"
                    aria-label={`Delete playlist ${playlist.name}`}
                    title="Delete playlist"
                    onClick={() => onDelete(playlist.id)}
                  >
                    <DeleteOutlineRounded fontSize="small" />
                  </IconButton>
                </Stack>
              </Box>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
}

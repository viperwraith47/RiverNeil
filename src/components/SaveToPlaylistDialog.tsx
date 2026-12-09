import { useState } from "react";
import type { FormEvent } from "react";
import AddRounded from "@mui/icons-material/AddRounded";
import CheckRounded from "@mui/icons-material/CheckRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Playlist, Video } from "../lib/types";

interface SaveToPlaylistDialogProps {
  target: Video | null;
  playlists: Playlist[];
  onClose: () => void;
  onCreatePlaylist: (name: string) => Promise<string | null>;
  onSaveToPlaylist: (playlistId: string, video: Video) => void;
}

const TITLE_ID = "save-to-playlist-title";

export function SaveToPlaylistDialog({
  target,
  playlists,
  onClose,
  onCreatePlaylist,
  onSaveToPlaylist,
}: SaveToPlaylistDialogProps) {
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!target) return null;

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setPending(true);
    setError(null);
    try {
      const id = await onCreatePlaylist(trimmed);
      if (id) onSaveToPlaylist(id, target);
      setName("");
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn't create playlist.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby={TITLE_ID}
    >
      <DialogTitle
        id={TITLE_ID}
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          pr: 2,
          pb: 1,
        }}
      >
        <Typography variant="h6">Save to playlist</Typography>
        <IconButton size="small" aria-label="Close" onClick={onClose}>
          <CloseRounded fontSize="small" />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        <Typography variant="body2" color="text.secondary" noWrap title={target.title}>
          {target.title}
        </Typography>
        <Box
          sx={{
            mt: 1.5,
            display: "flex",
            flexDirection: "column",
            gap: 0.5,
            maxHeight: 240,
            overflowY: "auto",
          }}
        >
          {playlists.map((playlist) => {
            const saved = playlist.items.some(
              (video) => video.id === target.id,
            );
            return (
              <Button
                key={playlist.id}
                fullWidth
                sx={{
                  justifyContent: "space-between",
                  px: 1.5,
                  py: 1,
                  color: "text.primary",
                  textAlign: "left",
                  "&:hover": { bgcolor: "action.hover" },
                }}
                onClick={() => {
                  onSaveToPlaylist(playlist.id, target);
                  onClose();
                }}
              >
                <Box
                  component="span"
                  sx={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {playlist.name}
                </Box>
                {saved && (
                  <CheckRounded
                    fontSize="small"
                    sx={{ color: "primary.main", flexShrink: 0 }}
                    aria-label="Already saved"
                  />
                )}
              </Button>
            );
          })}
        </Box>
        <Divider sx={{ my: 1.5 }} />
        <form onSubmit={handleCreate}>
          <Stack direction="row" spacing={1}>
            <TextField
              fullWidth
              size="small"
              placeholder="New playlist name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              slotProps={{
                htmlInput: { "aria-label": "New playlist name" },
              }}
            />
            <Button
              type="submit"
              variant="contained"
              startIcon={<AddRounded />}
              disabled={!name.trim() || pending}
            >
              Create
            </Button>
          </Stack>
          {error && (
            <Typography variant="body2" color="error" sx={{ mt: 1 }}>
              {error}
            </Typography>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

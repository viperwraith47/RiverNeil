import { useState } from "react";
import type { FormEvent } from "react";
import { Check, Plus, X } from "lucide-react";
import type { Playlist, Video } from "../lib/types";

interface SaveToPlaylistDialogProps {
  target: Video | null;
  playlists: Playlist[];
  onClose: () => void;
  onCreatePlaylist: (name: string) => Promise<string | null>;
  onSaveToPlaylist: (playlistId: string, video: Video) => void;
}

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
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal glass"
        role="dialog"
        aria-label="Save to playlist"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal__header">
          <h2 className="modal__title">Save to playlist</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <p className="modal__track" title={target.title}>
          {target.title}
        </p>

        <ul className="modal__list">
          {playlists.map((playlist) => {
            const saved = playlist.items.some(
              (video) => video.id === target.id,
            );
            return (
              <li key={playlist.id}>
                <button
                  type="button"
                  className="modal__list-item"
                  onClick={() => {
                    onSaveToPlaylist(playlist.id, target);
                    onClose();
                  }}
                >
                  <span>{playlist.name}</span>
                  {saved && (
                    <Check
                      size={16}
                      className="modal__saved"
                      aria-label="Already saved"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <form className="modal__create" onSubmit={handleCreate}>
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="New playlist name"
            aria-label="New playlist name"
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!name.trim() || pending}
          >
            <Plus size={16} /> Create
          </button>
          {error && <p className="modal__error">{error}</p>}
        </form>
      </div>
    </div>
  );
}

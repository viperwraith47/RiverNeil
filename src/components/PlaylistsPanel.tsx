import { useState } from "react";
import type { FormEvent } from "react";
import { ListMusic, Play, Plus, Trash2 } from "lucide-react";
import type { Playlist, Video } from "../lib/types";

interface PlaylistsPanelProps {
  playlists: Playlist[];
  onPlay: (items: Video[], startIndex?: number) => void;
  onDelete: (id: string) => void;
  onCreate: (name: string) => void;
}

export function PlaylistsPanel({
  playlists,
  onPlay,
  onDelete,
  onCreate,
}: PlaylistsPanelProps) {
  const [name, setName] = useState("");

  const handleCreate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    setName("");
  };

  return (
    <div className="playlists">
      <div className="playlists__header">
        <h2 className="playlists__heading">Playlists</h2>
        <form className="playlists__create" onSubmit={handleCreate}>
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
            disabled={!name.trim()}
          >
            <Plus size={16} /> Create
          </button>
        </form>
      </div>

      {playlists.length === 0 ? (
        <div className="state">
          <ListMusic size={28} />
          <p>
            No playlists yet — save a track from search to build your first one.
          </p>
        </div>
      ) : (
        <div className="playlists__grid">
          {playlists.map((playlist) => (
            <div key={playlist.id} className="playlist-card glass">
              <div className="playlist-card__covers">
                {playlist.items.slice(0, 3).map((video) => (
                  <img key={video.id} src={video.thumbnail} alt="" />
                ))}
                {playlist.items.length === 0 && (
                  <span className="playlist-card__empty">&nbsp;</span>
                )}
              </div>
              <div className="playlist-card__body">
                <p className="playlist-card__name" title={playlist.name}>
                  {playlist.name}
                </p>
                <p className="playlist-card__count">
                  {playlist.items.length}{" "}
                  {playlist.items.length === 1 ? "track" : "tracks"}
                </p>
                <div className="playlist-card__actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => onPlay(playlist.items)}
                    disabled={playlist.items.length === 0}
                  >
                    <Play size={16} fill="currentColor" /> Play
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onDelete(playlist.id)}
                    aria-label={`Delete playlist ${playlist.name}`}
                    title="Delete playlist"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { ListMusic, Trash2, X } from "lucide-react";
import type { QueueState } from "../lib/types";
import { PlayingIndicator } from "./PlayingIndicator";

interface QueueDrawerProps {
  open: boolean;
  queue: QueueState;
  onClose: () => void;
  onJumpTo: (index: number) => void;
  onRemove: (index: number) => void;
  onClear: () => void;
}

export function QueueDrawer({
  open,
  queue,
  onClose,
  onJumpTo,
  onRemove,
  onClear,
}: QueueDrawerProps) {
  if (!open) return null;

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <aside
        className="drawer glass"
        role="dialog"
        aria-label="Queue"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer__header">
          <h2 className="drawer__title">
            <ListMusic size={18} /> Queue
          </h2>
          <div className="drawer__actions">
            {queue.items.length > 0 && (
              <button type="button" className="btn btn-ghost" onClick={onClear}>
                Clear
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close queue"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {queue.items.length === 0 ? (
          <div className="state">
            <ListMusic size={28} />
            <p>Your queue is empty — add tracks from search results.</p>
          </div>
        ) : (
          <ul className="queue-list">
            {queue.items.map((video, index) => (
              <li key={`${video.id}-${index}`} className="queue-item">
                <button
                  type="button"
                  className={`queue-item__main ${index === queue.currentIndex ? "is-current" : ""}`}
                  onClick={() => onJumpTo(index)}
                >
                  <img
                    src={video.thumbnail}
                    alt=""
                    className="queue-item__thumb"
                  />
                  <span className="queue-item__text">
                    <span className="queue-item__title">{video.title}</span>
                    <span className="queue-item__channel">{video.channel}</span>
                  </span>
                  {index === queue.currentIndex && (
                    <span className="queue-item__now">
                      <PlayingIndicator />
                      Now playing
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onRemove(index)}
                  aria-label={`Remove ${video.title} from queue`}
                  title="Remove"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

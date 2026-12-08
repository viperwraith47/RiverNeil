import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Video } from "../lib/types";
import { LikedSongsView } from "./LikedSongsView";

const videos: Video[] = [
  {
    id: "v1",
    title: "Lo-fi Beats",
    channel: "Lofi Girl",
    thumbnail: "t1",
    duration: 225,
  },
  {
    id: "v2",
    title: "Midnight Study Session",
    channel: "Lofi Girl",
    thumbnail: "t2",
    duration: 3601,
  },
];

function renderView(
  overrides: Partial<Parameters<typeof LikedSongsView>[0]> = {},
) {
  const props = {
    videos,
    loading: false,
    error: null,
    onPlay: vi.fn(),
    onShuffle: vi.fn(),
    onRemove: vi.fn(),
    onAddToQueue: vi.fn(),
    onSaveToPlaylist: vi.fn(),
    ...overrides,
  };
  const mocked = {
    onPlay: props.onPlay as ReturnType<typeof vi.fn>,
    onShuffle: props.onShuffle as ReturnType<typeof vi.fn>,
    onRemove: props.onRemove as ReturnType<typeof vi.fn>,
    onAddToQueue: props.onAddToQueue as ReturnType<typeof vi.fn>,
    onSaveToPlaylist: props.onSaveToPlaylist as ReturnType<typeof vi.fn>,
  };
  return {
    ...mocked,
    ...render(<LikedSongsView {...props} />),
  };
}

describe("LikedSongsView", () => {
  it("renders count and total duration", () => {
    renderView();
    expect(screen.getByText("Liked Songs")).toBeInTheDocument();
    expect(screen.getByText("2 songs · 1:03:46")).toBeInTheDocument();
  });

  it("play plays the full list", () => {
    const { onPlay } = renderView();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(onPlay).toHaveBeenCalledWith(videos);
  });

  it("shuffle plays a shuffled list", () => {
    const { onShuffle } = renderView();
    fireEvent.click(screen.getByRole("button", { name: "Shuffle" }));
    expect(onShuffle).toHaveBeenCalledTimes(1);
    expect(onShuffle).toHaveBeenCalledWith(videos);
  });

  it("unheart removes the row", () => {
    const { onRemove } = renderView();
    fireEvent.click(screen.getByRole("button", { name: "Unlike Lo-fi Beats" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledWith(videos[0]);
  });

  it("renders the empty state with no videos", () => {
    renderView({ videos: [] });
    expect(
      screen.getByText("Heart any track to add it here."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Play" }),
    ).not.toBeInTheDocument();
  });

  it("renders the error state", () => {
    renderView({ error: "Boom" });
    expect(screen.getByText("Boom")).toBeInTheDocument();
  });

  it("renders a spinner while loading", () => {
    renderView({ loading: true });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });
});

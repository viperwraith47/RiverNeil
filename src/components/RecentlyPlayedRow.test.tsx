import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Video } from "../lib/types";
import { RecentlyPlayedRow } from "./RecentlyPlayedRow";

function makeVideo(id: string, title: string): Video {
  return { id, title, channel: "Channel", thumbnail: "" };
}

function renderRow({
  videos = [],
  loading = false,
  onPlay = vi.fn(),
}: {
  videos?: Video[];
  loading?: boolean;
  onPlay?: (video: Video) => void;
} = {}) {
  return render(
    <MemoryRouter>
      <RecentlyPlayedRow
        videos={videos}
        loading={loading}
        onPlay={onPlay}
        onAddToQueue={vi.fn()}
        onSaveToPlaylist={vi.fn()}
      />
    </MemoryRouter>,
  );
}

describe("RecentlyPlayedRow", () => {
  it("renders videos in the given (most recent first) order", () => {
    const videos = [makeVideo("v1", "First"), makeVideo("v2", "Second")];
    renderRow({ videos });

    const row = screen.getByTestId("recently-played-row");
    const cards = within(row).getAllByTestId("video-card");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("First");
    expect(cards[1]).toHaveTextContent("Second");
  });

  it("renders skeleton cards while loading", () => {
    renderRow({ loading: true });

    expect(screen.getByText("Recently played")).toBeInTheDocument();
    expect(screen.getAllByTestId("recently-played-skeleton")).toHaveLength(6);
  });

  it("renders nothing when there are no videos", () => {
    renderRow({ videos: [] });

    expect(screen.queryByText("Recently played")).not.toBeInTheDocument();
    expect(screen.queryByTestId("recently-played-row")).not.toBeInTheDocument();
  });

  it("calls onPlay when a card play button is clicked", async () => {
    const user = userEvent.setup();
    const onPlay = vi.fn();
    const videos = [makeVideo("v1", "First")];
    renderRow({ videos, onPlay });

    await user.click(screen.getByRole("button", { name: "Play First" }));

    expect(onPlay).toHaveBeenCalledWith(videos[0]);
  });
});

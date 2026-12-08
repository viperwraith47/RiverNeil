import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ResultsGrid, type SearchState } from "./ResultsGrid";
import type { Playlist, Video } from "../lib/types";

const videos: Video[] = [
  { id: "v1", title: "One", channel: "Ch A", thumbnail: "t1", duration: 60 },
  { id: "v2", title: "Two", channel: "Ch B", thumbnail: "t2", duration: 120 },
];

const baseProps = {
  onPlay: vi.fn(),
  onAddToQueue: vi.fn(),
  onSaveToPlaylist: vi.fn(),
};

function renderGrid(
  search: Partial<SearchState>,
  props: Partial<React.ComponentProps<typeof ResultsGrid>> = {},
) {
  const full: SearchState = {
    query: "",
    results: [],
    loading: false,
    error: null,
    ...search,
  };
  return render(
    <MemoryRouter>
      <ResultsGrid search={full} {...baseProps} {...props} />
    </MemoryRouter>,
  );
}

describe("ResultsGrid", () => {
  it("renders a card per result", () => {
    renderGrid({ query: "lofi", results: videos });
    expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(2);
    expect(screen.getByText("One")).toBeInTheDocument();
    expect(screen.getByText("Two")).toBeInTheDocument();
  });

  it("shows loading spinner while loading", () => {
    renderGrid({ query: "lofi", loading: true });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("shows the empty state before a query", () => {
    renderGrid({});
    expect(screen.getByText(/search for a song/i)).toBeInTheDocument();
  });

  it("shows the error state on failure", () => {
    renderGrid({ query: "lofi", error: "Worker failed" });
    expect(screen.getByText("Worker failed")).toBeInTheDocument();
  });

  describe("result filters", () => {
    const playlists: Playlist[] = [
      {
        id: "pl1",
        name: "My Lofi Mix",
        createdAt: 0,
        items: [videos[0]],
      },
    ];

    it("filters results by Songs/Artists/Playlists chips", async () => {
      const user = userEvent.setup();
      renderGrid({ query: "lofi", results: videos }, { playlists });

      expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(2);

      await user.click(screen.getByRole("button", { name: "Songs" }));
      expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(2);

      await user.click(screen.getByRole("button", { name: "Artists" }));
      expect(screen.getByText(/no artists found/i)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Playlists" }));
      expect(screen.getByText("My Lofi Mix")).toBeInTheDocument();
    });

    it("shows empty state when a filter matches nothing", async () => {
      const user = userEvent.setup();
      renderGrid({ query: "lofi", results: videos });

      await user.click(screen.getByRole("button", { name: "Playlists" }));
      expect(screen.getByText(/no playlists match/i)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Artists" }));
      expect(screen.getByText(/no artists found/i)).toBeInTheDocument();
    });
  });
});

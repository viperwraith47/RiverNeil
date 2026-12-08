import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ResultsGrid, type SearchState } from "./ResultsGrid";
import type { Video } from "../lib/types";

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
    it("toggles between the All and Songs chips", async () => {
      const user = userEvent.setup();
      renderGrid({ query: "lofi", results: videos });

      expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(2);

      await user.click(screen.getByRole("button", { name: "Songs" }));
      expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(2);

      await user.click(screen.getByRole("button", { name: "All" }));
      expect(screen.getAllByRole("button", { name: /^Play / })).toHaveLength(2);
    });

    it("does not expose unimplemented Artists/Playlists chips", () => {
      renderGrid({ query: "lofi", results: videos });

      expect(
        screen.queryByRole("button", { name: "Artists" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Playlists" }),
      ).not.toBeInTheDocument();
    });
  });
});

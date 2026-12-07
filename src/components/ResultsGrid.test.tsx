import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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

function renderGrid(search: Partial<SearchState>) {
  const full: SearchState = {
    query: "",
    results: [],
    loading: false,
    error: null,
    ...search,
  };
  return render(<ResultsGrid search={full} {...baseProps} />);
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
});

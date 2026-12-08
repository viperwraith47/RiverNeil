import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { DiscoverPanel, type DiscoverState } from "./DiscoverPanel";
import type { Video } from "../lib/types";

const videos: Video[] = [
  {
    id: "v1",
    title: "Trend One",
    channel: "Ch",
    thumbnail: "t1",
    duration: 90,
  },
];

const baseProps = {
  onPlay: vi.fn(),
  onAddToQueue: vi.fn(),
  onSaveToPlaylist: vi.fn(),
};

function renderPanel(discover: Partial<DiscoverState>) {
  const full: DiscoverState = {
    results: [],
    loading: false,
    error: null,
    ...discover,
  };
  return render(
    <MemoryRouter>
      <DiscoverPanel discover={full} {...baseProps} />
    </MemoryRouter>,
  );
}

describe("DiscoverPanel", () => {
  it("renders trending cards", () => {
    renderPanel({ results: videos });
    expect(screen.getByText("Trend One")).toBeInTheDocument();
    expect(screen.getByText("1:30")).toBeInTheDocument();
  });

  it("shows loading spinner while loading", () => {
    renderPanel({ loading: true });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("shows the empty state", () => {
    renderPanel({});
    expect(
      screen.getByText(/nothing to discover right now/i),
    ).toBeInTheDocument();
  });

  it("shows the error state on failure", () => {
    renderPanel({ error: "Discover failed" });
    expect(screen.getByText("Discover failed")).toBeInTheDocument();
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it, vi } from "vitest";
import { theme } from "../theme";
import type { Video } from "../lib/types";
import { UpNext } from "./UpNext";

const video = (id: string, title: string): Video => ({
  id,
  title,
  channel: "Some Artist",
  thumbnail: "https://example.com/thumb.jpg",
  duration: 180,
});

const related: Video[] = [
  video("r1", "Related Track 1"),
  video("r2", "Related Track 2"),
];

function renderUpNext(overrides: Record<string, unknown> = {}) {
  const props = {
    videos: related,
    loading: false,
    onPlayNext: vi.fn(),
    onAddToQueue: vi.fn(),
    ...overrides,
  };
  render(
    <ThemeProvider theme={theme}>
      <UpNext {...props} />
    </ThemeProvider>,
  );
  return props;
}

describe("UpNext", () => {
  it("renders related videos for the current track", () => {
    renderUpNext();
    expect(screen.getByText("Related Track 1")).toBeInTheDocument();
    expect(screen.getByText("Related Track 2")).toBeInTheDocument();
    expect(screen.getAllByText("Some Artist")).toHaveLength(2);
  });

  it("renders skeletons while loading", () => {
    renderUpNext({ loading: true });
    expect(document.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThan(
      0,
    );
  });

  it("shows the empty state with no related videos", () => {
    renderUpNext({ videos: [] });
    expect(
      screen.getByText(/no related videos right now/i),
    ).toBeInTheDocument();
  });

  it("play next inserts at the current position", () => {
    const { onPlayNext } = renderUpNext();
    fireEvent.click(screen.getByLabelText("Play next Related Track 1"));
    expect(onPlayNext).toHaveBeenCalledWith(related[0]);
  });

  it("add to queue appends the related video", () => {
    const { onAddToQueue } = renderUpNext();
    fireEvent.click(screen.getByLabelText("Add to queue Related Track 2"));
    expect(onAddToQueue).toHaveBeenCalledWith(related[1]);
  });
});

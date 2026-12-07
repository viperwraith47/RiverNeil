import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@mui/material/styles";
import { theme } from "../theme";
import { NowPlayingBar } from "./NowPlayingBar";
import type { PlayerStatus } from "../hooks/useYoutubePlayer";
import type { Video } from "../lib/types";

const video: Video = {
  id: "v1",
  title: "Some Track",
  channel: "Some Artist",
  thumbnail: "https://example.com/thumb.jpg",
  duration: 200,
};

function renderBar(overrides: Record<string, unknown> = {}) {
  const props = {
    video: null,
    status: "idle" as PlayerStatus,
    currentTime: 0,
    duration: 0,
    volume: 80,
    hasPrevious: false,
    hasNext: false,
    shuffle: false,
    repeat: "off" as const,
    onTogglePlay: vi.fn(),
    onPrevious: vi.fn(),
    onNext: vi.fn(),
    onToggleShuffle: vi.fn(),
    onCycleRepeat: vi.fn(),
    onSeek: vi.fn(),
    onVolume: vi.fn(),
    onOpenQueue: vi.fn(),
    onOpenNowPlaying: vi.fn(),
    ...overrides,
  };
  render(
    <ThemeProvider theme={theme}>
      <NowPlayingBar {...props} />
    </ThemeProvider>,
  );
  return props;
}

describe("NowPlayingBar", () => {
  it("renders track title, channel, and thumbnail when a video is set", () => {
    renderBar({ video, hasPrevious: true, hasNext: true });
    expect(screen.getByText("Some Track")).toBeInTheDocument();
    expect(screen.getByText("Some Artist")).toBeInTheDocument();
    expect(
      document.querySelector('img[src="https://example.com/thumb.jpg"]'),
    ).toBeInTheDocument();
  });

  it("shows the empty state when nothing is playing", () => {
    renderBar();
    expect(
      screen.getByText(/nothing playing — search and pick a track/i),
    ).toBeInTheDocument();
  });

  it("play/pause reflects status prop", () => {
    renderBar({ video, status: "paused", hasPrevious: true, hasNext: true });
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    renderBar({ video, status: "playing", hasPrevious: true, hasNext: true });
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("shows buffering progress while status is buffering", () => {
    renderBar({
      video,
      status: "buffering",
      hasPrevious: true,
      hasNext: true,
    });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
  });

  it("seek slider value maps to currentTime/duration", () => {
    const props = renderBar({
      video,
      currentTime: 50,
      duration: 200,
      hasPrevious: true,
      hasNext: true,
    });
    const slider = screen.getByRole("slider", { name: "Seek" });
    expect(slider).toHaveValue("50");
    fireEvent.change(slider, { target: { value: "120" } });
    expect(props.onSeek).toHaveBeenCalledWith(120);
  });

  it("volume slider calls onVolume on change", () => {
    const props = renderBar({
      video,
      hasPrevious: true,
      hasNext: true,
    });
    const slider = screen.getByRole("slider", { name: "Volume" });
    expect(slider).toHaveValue("80");
    fireEvent.change(slider, { target: { value: "45" } });
    expect(props.onVolume).toHaveBeenCalledWith(45);
  });

  it("queue button calls onOpenQueue", () => {
    const props = renderBar();
    fireEvent.click(screen.getByRole("button", { name: "Open queue" }));
    expect(props.onOpenQueue).toHaveBeenCalledTimes(1);
  });

  it("cover button opens the now playing view", () => {
    const props = renderBar({ video, hasPrevious: true, hasNext: true });
    fireEvent.click(screen.getByRole("button", { name: "Open now playing" }));
    expect(props.onOpenNowPlaying).toHaveBeenCalledTimes(1);
  });

  it("transport buttons are disabled without a video", () => {
    renderBar();
    expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Previous track" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next track" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Shuffle queue" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Repeat: off" })).toBeDisabled();
    expect(screen.getByRole("slider", { name: "Seek" })).toBeDisabled();
  });

  it("shuffle/repeat reflect pressed state", () => {
    renderBar({
      video,
      shuffle: true,
      repeat: "one",
      hasPrevious: true,
      hasNext: true,
    });
    expect(
      screen.getByRole("button", { name: "Shuffle queue" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Repeat: one" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});

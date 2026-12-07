import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VideoCard } from "./VideoCard";
import type { Video } from "../lib/types";

const video: Video = {
  id: "v1",
  title:
    "A very long title that keeps going well beyond twenty five characters",
  channel: "A Very Long Channel Name For Artists",
  thumbnail: "https://img.youtube.com/vi/v1/hqdefault.jpg",
  duration: 65,
};

function renderCard() {
  const onPlay = vi.fn();
  const onAddToQueue = vi.fn();
  const onSaveToPlaylist = vi.fn();
  const { container } = render(
    <VideoCard
      video={video}
      onPlay={onPlay}
      onAddToQueue={onAddToQueue}
      onSaveToPlaylist={onSaveToPlaylist}
    />,
  );
  return { container, onPlay, onAddToQueue, onSaveToPlaylist };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("VideoCard", () => {
  it("renders thumbnail, title, channel, and duration badge", () => {
    const { container } = renderCard();
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      video.thumbnail,
    );
    expect(screen.getByText(video.title)).toBeInTheDocument();
    const channel = screen.getByTitle(video.channel);
    expect(channel).toHaveTextContent("A Very Long Chann…");
    expect(screen.getByText("1:05")).toBeInTheDocument();
  });

  it("play button calls onPlay with the video", () => {
    const { onPlay } = renderCard();
    fireEvent.click(
      screen.getByRole("button", { name: `Play ${video.title}` }),
    );
    expect(onPlay).toHaveBeenCalledWith(video);
  });

  it("queue and save buttons call their handlers", () => {
    const { onAddToQueue, onSaveToPlaylist } = renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Add to queue" }));
    expect(onAddToQueue).toHaveBeenCalledWith(video);
    fireEvent.click(screen.getByRole("button", { name: "Save to playlist" }));
    expect(onSaveToPlaylist).toHaveBeenCalledWith(video);
  });

  it("shows the play control only while hovered on desktop", () => {
    renderCard();
    const overlay = screen.getByTestId("video-card-play-overlay");
    const card = screen.getByTestId("video-card");
    expect(overlay).toHaveStyle({ opacity: 0 });
    fireEvent.mouseEnter(card);
    expect(overlay).toHaveStyle({ opacity: 1 });
    fireEvent.mouseLeave(card);
    expect(overlay).toHaveStyle({ opacity: 0 });
  });

  it("keeps the play control visible on touch devices", () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(hover: none)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    renderCard();
    expect(screen.getByTestId("video-card-play-overlay")).toHaveStyle({
      opacity: 1,
    });
  });
});

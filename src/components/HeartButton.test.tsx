import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Video } from "../lib/types";
import { HeartButton } from "./HeartButton";

const video: Video = {
  id: "v1",
  title: "Song",
  channel: "Artist",
  thumbnail: "t",
};

describe("HeartButton", () => {
  it("renders an outline heart when not liked", () => {
    render(<HeartButton video={video} liked={false} onToggle={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Like Song" }),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-testid="FavoriteBorderIcon"]'),
    ).toBeTruthy();
    expect(document.querySelector('[data-testid="FavoriteIcon"]')).toBeNull();
  });

  it("renders a filled heart when liked", () => {
    render(<HeartButton video={video} liked onToggle={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Unlike Song" }),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-testid="FavoriteIcon"]')).toBeTruthy();
  });

  it("calls onToggle with the video", () => {
    const onToggle = vi.fn();
    render(<HeartButton video={video} liked={false} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole("button", { name: "Like Song" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith(video);
  });
});

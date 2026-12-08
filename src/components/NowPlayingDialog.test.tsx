import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it, vi } from "vitest";
import { theme } from "../theme";
import { NowPlayingDialog } from "./NowPlayingDialog";
import type { PlayerStatus } from "../hooks/useYoutubePlayer";
import type { QueueState, Video } from "../lib/types";

const video: Video = {
  id: "v1",
  title: "Some Track",
  channel: "Some Artist",
  thumbnail: "https://example.com/cover.jpg",
  duration: 200,
};

const queue: QueueState = {
  items: [
    video,
    {
      id: "v2",
      title: "Other Track",
      channel: "Other Artist",
      thumbnail: "",
      duration: 180,
    },
  ],
  currentIndex: 0,
};

function renderDialog(overrides: Record<string, unknown> = {}) {
  const props = {
    open: true,
    onClose: vi.fn(),
    video,
    status: "playing" as PlayerStatus,
    currentTime: 30,
    duration: 200,
    volume: 80,
    shuffle: false,
    repeat: "off" as const,
    queue,
    onTogglePlay: vi.fn(),
    onPrevious: vi.fn(),
    onNext: vi.fn(),
    onToggleShuffle: vi.fn(),
    onCycleRepeat: vi.fn(),
    onSeek: vi.fn(),
    onVolume: vi.fn(),
    onOpenQueue: vi.fn(),
    onJumpTo: vi.fn(),
    onRemove: vi.fn(),
    onReorder: vi.fn(),
    onPlayNext: vi.fn(),
    onMoveToTop: vi.fn(),
    relatedVideos: [],
    relatedLoading: false,
    autoplay: true,
    onToggleAutoplay: vi.fn(),
    onPlayNextVideo: vi.fn(),
    onAddToQueue: vi.fn(),
    ...overrides,
  };
  render(
    <ThemeProvider theme={theme}>
      <NowPlayingDialog {...props} />
    </ThemeProvider>,
  );
  return props;
}

describe("NowPlayingDialog", () => {
  it("opens and closes via props", () => {
    renderDialog({ open: false });
    expect(
      screen.queryByRole("button", { name: "Close now playing" }),
    ).not.toBeInTheDocument();

    renderDialog();
    expect(
      screen.getByRole("button", { name: "Close now playing" }),
    ).toBeInTheDocument();
  });

  it("close button calls onClose", async () => {
    const user = userEvent.setup();
    const props = renderDialog();
    await user.click(screen.getByRole("button", { name: "Close now playing" }));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("renders large cover and metadata", () => {
    renderDialog();
    expect(screen.getAllByText("Some Track").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Some Artist").length).toBeGreaterThanOrEqual(1);
    expect(
      document.querySelector('img[src="https://example.com/cover.jpg"]'),
    ).toBeInTheDocument();
  });

  it("seek slider seeks", () => {
    const props = renderDialog();
    const slider = screen.getByRole("slider", { name: "Seek" });
    expect(slider).toHaveValue("30");
    fireEvent.change(slider, { target: { value: "120" } });
    expect(props.onSeek).toHaveBeenCalledWith(120);
  });

  it("full screen on small viewport", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
    try {
      renderDialog();
      expect(
        document.querySelector(".MuiDialog-paperFullScreen"),
      ).toBeInTheDocument();
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it("queue tab shows current queue items", async () => {
    const user = userEvent.setup();
    renderDialog();
    expect(screen.getAllByText("Some Track").length).toBe(2);
    expect(screen.getByText("Other Track")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Up next" }));
    expect(
      screen.getByText(/no related videos right now/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Some Track").length).toBe(1);
    expect(screen.queryByText("Other Track")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Queue" }));
    expect(screen.getByText("Other Track")).toBeInTheDocument();
  });

  it("up next tab renders related videos", async () => {
    const user = userEvent.setup();
    renderDialog({
      relatedVideos: [
        {
          id: "r1",
          title: "Related Track",
          channel: "Related Artist",
          thumbnail: "",
        },
      ],
    });

    await user.click(screen.getByRole("tab", { name: "Up next" }));
    expect(screen.getByText("Related Track")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Play next Related Track/ }),
    ).toBeInTheDocument();
  });
});

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it, vi } from "vitest";
import { theme } from "../theme";
import type { Video } from "../lib/types";
import { TrackList } from "./TrackList";

const videoA: Video = {
  id: "a",
  title: "Track A",
  channel: "Channel",
  thumbnail: "",
  duration: 180,
};
const videoB: Video = {
  id: "b",
  title: "Track B",
  channel: "Channel",
  thumbnail: "",
  duration: 240,
};
const videoC: Video = {
  id: "c",
  title: "Track C",
  channel: "Channel",
  thumbnail: "",
};

vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/core")>();
  const RealDndContext = actual.DndContext;
  const WrappedDndContext = (props: ComponentProps<typeof RealDndContext>) => {
    (
      WrappedDndContext as unknown as { lastOnDragEnd?: unknown }
    ).lastOnDragEnd = props.onDragEnd;
    return <RealDndContext {...props} />;
  };
  return { ...actual, DndContext: WrappedDndContext };
});

vi.mock("@dnd-kit/sortable", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/sortable")>();
  return {
    ...actual,
    useSortable: () => ({
      attributes: {},
      listeners: {},
      setNodeRef: () => {},
      transform: null,
      transition: undefined,
      isDragging: false,
    }),
  };
});

function buildHandlers() {
  return {
    onPlay: vi.fn(),
    onRemove: vi.fn(),
    onReorder: vi.fn(),
    onPlayNext: vi.fn(),
    onMoveToTop: vi.fn(),
    onToggleLike: vi.fn(),
    onAddToQueue: vi.fn(),
    onSaveToPlaylist: vi.fn(),
  };
}

function renderTrackList(
  handlers = buildHandlers(),
  props: Partial<ComponentProps<typeof TrackList>> = {},
) {
  render(
    <ThemeProvider theme={theme}>
      <TrackList
        videos={[videoA, videoB, videoC]}
        currentIndex={1}
        showIndex
        onPlay={handlers.onPlay}
        onRemove={handlers.onRemove}
        onReorder={handlers.onReorder}
        onPlayNext={handlers.onPlayNext}
        onMoveToTop={handlers.onMoveToTop}
        onToggleLike={handlers.onToggleLike}
        isLiked={(id) => id === "b"}
        onAddToQueue={handlers.onAddToQueue}
        onSaveToPlaylist={handlers.onSaveToPlaylist}
        {...props}
      />
    </ThemeProvider>,
  );
  return handlers;
}

describe("TrackList", () => {
  it("renders videos in order with index, duration, and now-playing row", () => {
    renderTrackList();
    expect(screen.getByText("Track A")).toBeInTheDocument();
    expect(screen.getByText("Track B")).toBeInTheDocument();
    expect(screen.getByText("Track C")).toBeInTheDocument();
    expect(screen.getByText("3:00")).toBeInTheDocument();
    expect(screen.getByText("4:00")).toBeInTheDocument();
    expect(screen.getByText("Now playing")).toBeInTheDocument();
  });

  it("drag reorder calls onReorder with from/to indices", async () => {
    const handlers = renderTrackList();
    const DndContextMock = (await import("@dnd-kit/core"))
      .DndContext as unknown as { lastOnDragEnd?: (event: unknown) => void };
    await act(async () => {
      DndContextMock.lastOnDragEnd?.({
        active: { id: "a" },
        over: { id: "c" },
      });
    });
    expect(handlers.onReorder).toHaveBeenCalledWith(0, 2);
  });

  it("clicking cover plays the track at that index", async () => {
    const user = userEvent.setup();
    const handlers = renderTrackList();
    const rows = screen.getAllByRole("listitem");
    await user.click(within(rows[2]).getByRole("button", { name: "" }));
    expect(handlers.onPlay).toHaveBeenCalledWith(2);
  });

  it("context menu offers play next / move to top / remove", async () => {
    const user = userEvent.setup();
    const handlers = renderTrackList();
    await user.click(
      screen.getByRole("button", { name: "More actions for Track C" }),
    );
    const menu = screen.getByRole("menu");
    await user.click(within(menu).getByText("Play next"));
    expect(handlers.onPlayNext).toHaveBeenCalledWith(2);

    await user.click(
      screen.getByRole("button", { name: "More actions for Track C" }),
    );
    await user.click(within(screen.getByRole("menu")).getByText("Move to top"));
    expect(handlers.onMoveToTop).toHaveBeenCalledWith(2);

    await user.click(
      screen.getByRole("button", { name: "More actions for Track C" }),
    );
    await user.click(within(screen.getByRole("menu")).getByText("Remove"));
    expect(handlers.onRemove).toHaveBeenCalledWith(2);
  });

  it("heart reflects liked state and toggles via onToggleLike", async () => {
    const user = userEvent.setup();
    const handlers = renderTrackList();
    const likedButton = screen.getByRole("button", {
      name: "Unlike Track B",
    });
    expect(likedButton).toBeInTheDocument();
    await user.click(likedButton);
    expect(handlers.onToggleLike).toHaveBeenCalledWith(videoB);
    await user.click(screen.getByRole("button", { name: "Like Track A" }));
    expect(handlers.onToggleLike).toHaveBeenCalledWith(videoA);
  });

  it("renders queue/save actions only when handlers are provided", () => {
    renderTrackList(buildHandlers(), {
      onAddToQueue: undefined,
      onSaveToPlaylist: undefined,
      onToggleLike: undefined,
    });
    expect(
      screen.queryByRole("button", { name: "Add to queue" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save to playlist" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Like Track A" }),
    ).not.toBeInTheDocument();
  });
});

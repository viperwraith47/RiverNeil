import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it, vi } from "vitest";
import { theme } from "../theme";
import type { Playlist, Video } from "../lib/types";
import { PlaylistDetail } from "./PlaylistDetail";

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

const playlist: Playlist = {
  id: "pl-1",
  name: "My Mix",
  createdAt: 0,
  items: [videoA, videoB],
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
    onShuffle: vi.fn(),
    onDelete: vi.fn(),
    onRename: vi.fn().mockResolvedValue(undefined),
    onReorder: vi.fn(),
    onRemove: vi.fn(),
    onAddSongs: vi.fn(),
    onRequestLogin: vi.fn(),
  };
}

function renderPlaylistDetail(
  handlers = buildHandlers(),
  props: Partial<ComponentProps<typeof PlaylistDetail>> = {},
) {
  const searchFn = vi
    .fn()
    .mockResolvedValue([
      { id: "s1", title: "Suggested Track", channel: "Channel", thumbnail: "" },
    ]);
  render(
    <ThemeProvider theme={theme}>
      <PlaylistDetail
        playlist={playlist}
        loading={false}
        isOwner
        onPlay={handlers.onPlay}
        onShuffle={handlers.onShuffle}
        onDelete={handlers.onDelete}
        onRename={handlers.onRename}
        onReorder={handlers.onReorder}
        onRemove={handlers.onRemove}
        onAddSongs={handlers.onAddSongs}
        onRequestLogin={handlers.onRequestLogin}
        searchFn={searchFn}
        onToggleLike={vi.fn()}
        isLiked={() => false}
        {...props}
      />
    </ThemeProvider>,
  );
  return handlers;
}

describe("PlaylistDetail", () => {
  it("renders header stats", () => {
    renderPlaylistDetail();
    expect(screen.getByText("My Mix")).toBeInTheDocument();
    expect(screen.getByText(/2 songs/)).toBeInTheDocument();
    expect(screen.getByText(/7:00/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });

  it("play builds the queue from items", async () => {
    const user = userEvent.setup();
    const handlers = renderPlaylistDetail();
    await user.click(screen.getByRole("button", { name: "Play" }));
    expect(handlers.onPlay).toHaveBeenCalledWith(playlist.items);
  });

  it("shuffle plays a shuffled queue", async () => {
    const user = userEvent.setup();
    const handlers = renderPlaylistDetail();
    await user.click(screen.getByRole("button", { name: "Shuffle" }));
    expect(handlers.onShuffle).toHaveBeenCalledTimes(1);
    const shuffled = handlers.onShuffle.mock.calls[0][0] as Video[];
    expect(shuffled).toHaveLength(2);
    expect(new Set(shuffled.map((video) => video.id))).toEqual(
      new Set(["a", "b"]),
    );
  });

  it("remove drops a track and keeps indices consistent", async () => {
    const user = userEvent.setup();
    const handlers = renderPlaylistDetail();
    await user.click(
      screen.getByRole("button", { name: "More actions for Track A" }),
    );
    await user.click(within(screen.getByRole("menu")).getByText("Remove"));
    expect(handlers.onRemove).toHaveBeenCalledWith("pl-1", 0);
  });

  it("drag reorder calls onReorder with playlist id", async () => {
    const handlers = renderPlaylistDetail();
    const DndContextMock = (await import("@dnd-kit/core"))
      .DndContext as unknown as { lastOnDragEnd?: (event: unknown) => void };
    await act(async () => {
      DndContextMock.lastOnDragEnd?.({
        active: { id: "a" },
        over: { id: "b" },
      });
    });
    expect(handlers.onReorder).toHaveBeenCalledWith("pl-1", 0, 1);
  });

  it("rename updates the name via onRename", async () => {
    const user = userEvent.setup();
    const handlers = renderPlaylistDetail();
    await user.click(screen.getByRole("button", { name: "Rename playlist" }));
    const input = screen.getByRole("textbox", { name: "Playlist name" });
    await user.clear(input);
    await user.type(input, "Renamed{Enter}");
    expect(handlers.onRename).toHaveBeenCalledWith("pl-1", "Renamed");
  });

  it("add songs searches and appends a selection", async () => {
    const user = userEvent.setup();
    const handlers = renderPlaylistDetail();
    await user.click(screen.getByRole("button", { name: "Add songs" }));
    const input = screen.getByPlaceholderText("Search songs to add");
    await user.type(input, "sugg");
    await screen.findByText("Suggested Track");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(handlers.onAddSongs).toHaveBeenCalledWith("pl-1", [
      expect.objectContaining({ id: "s1" }),
    ]);
  });

  it("shows empty state for a new playlist", () => {
    renderPlaylistDetail(buildHandlers(), {
      playlist: { ...playlist, items: [] },
    });
    expect(screen.getByText(/This playlist is empty/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
  });

  it("shows a login prompt when the playlist is private/unavailable", async () => {
    const user = userEvent.setup();
    const handlers = renderPlaylistDetail(buildHandlers(), {
      playlist: null,
      isOwner: false,
    });
    expect(screen.getByText("This playlist is private")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(handlers.onRequestLogin).toHaveBeenCalledTimes(1);
  });

  it("delete calls onDelete with the playlist id", async () => {
    const user = userEvent.setup();
    const handlers = renderPlaylistDetail();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(handlers.onDelete).toHaveBeenCalledWith("pl-1");
  });
});

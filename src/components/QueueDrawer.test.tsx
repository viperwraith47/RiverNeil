import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import type { ComponentProps } from "react";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it, vi } from "vitest";
import { theme } from "../theme";
import { EMPTY_QUEUE, removeAt, reorder } from "../lib/queue";
import type { QueueState, Video } from "../lib/types";
import { QueueDrawer } from "./QueueDrawer";

const videoA: Video = {
  id: "a",
  title: "Video A",
  channel: "Ch",
  thumbnail: "",
};
const videoB: Video = {
  id: "b",
  title: "Video B",
  channel: "Ch",
  thumbnail: "",
};
const videoC: Video = {
  id: "c",
  title: "Video C",
  channel: "Ch",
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

function queueItems(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("li")).map(
    (item) => item.querySelector(".MuiListItemText-primary")?.textContent ?? "",
  );
}

function buildHandlers() {
  return {
    onClose: vi.fn(),
    onJumpTo: vi.fn(),
    onRemove: vi.fn(),
    onClear: vi.fn(),
    onReorder: vi.fn(),
    onPlayNext: vi.fn(),
    onMoveToTop: vi.fn(),
  };
}

function renderDrawer(
  handlers = buildHandlers(),
  queue: QueueState = {
    items: [videoA, videoB, videoC],
    currentIndex: 1,
  },
) {
  render(
    <ThemeProvider theme={theme}>
      <QueueDrawer
        open
        queue={queue}
        onClose={handlers.onClose}
        onJumpTo={handlers.onJumpTo}
        onRemove={handlers.onRemove}
        onClear={handlers.onClear}
        onReorder={handlers.onReorder}
        onPlayNext={handlers.onPlayNext}
        onMoveToTop={handlers.onMoveToTop}
      />
    </ThemeProvider>,
  );
  return handlers;
}

function renderHarness() {
  const handlers = buildHandlers();
  function Harness() {
    const [queue, setQueue] = useState<QueueState>({
      items: [videoA, videoB, videoC],
      currentIndex: 1,
    });
    return (
      <ThemeProvider theme={theme}>
        <QueueDrawer
          open
          queue={queue}
          onClose={handlers.onClose}
          onJumpTo={handlers.onJumpTo}
          onRemove={(index) => {
            handlers.onRemove(index);
            setQueue((current) => removeAt(current, index));
          }}
          onClear={() => {
            handlers.onClear();
            setQueue(EMPTY_QUEUE);
          }}
          onReorder={(from, to) => {
            handlers.onReorder(from, to);
            setQueue((current) => reorder(current, from, to));
          }}
          onPlayNext={handlers.onPlayNext}
          onMoveToTop={handlers.onMoveToTop}
        />
      </ThemeProvider>
    );
  }
  render(<Harness />);
  return handlers;
}

describe("QueueDrawer", () => {
  it("renders queue items in order", () => {
    renderDrawer();
    expect(screen.getByText("Video A")).toBeInTheDocument();
    expect(screen.getByText("Video B")).toBeInTheDocument();
    expect(screen.getByText("Video C")).toBeInTheDocument();
    expect(screen.getByText("Now playing")).toBeInTheDocument();
  });

  it("drag reorder calls onReorder with the new order", async () => {
    const user = userEvent.setup();
    const handlers = renderHarness();
    const list = screen.getByRole("list");
    expect(queueItems(list)).toEqual(["Video A", "Video B", "Video C"]);

    const DndContextMock = (await import("@dnd-kit/core"))
      .DndContext as unknown as { lastOnDragEnd?: (event: unknown) => void };
    await act(async () => {
      DndContextMock.lastOnDragEnd?.({
        active: { id: "a" },
        over: { id: "c" },
      });
    });

    expect(handlers.onReorder).toHaveBeenCalledWith(0, 2);
    expect(queueItems(list)).toEqual(["Video B", "Video C", "Video A"]);
    await user.click(
      screen.getByRole("button", { name: "Remove Video A from queue" }),
    );
    expect(handlers.onRemove).toHaveBeenCalledWith(2);
  });

  it("remove calls onRemove with the right index", async () => {
    const user = userEvent.setup();
    const handlers = renderDrawer();
    await user.click(
      screen.getByRole("button", { name: "Remove Video B from queue" }),
    );
    expect(handlers.onRemove).toHaveBeenCalledWith(1);
  });

  it("context menu offers play next / move to top / remove", async () => {
    const user = userEvent.setup();
    const handlers = renderDrawer();
    await user.click(
      screen.getByRole("button", { name: "More actions for Video C" }),
    );
    const menu = screen.getByRole("menu");
    await user.click(within(menu).getByText("Play next"));
    expect(handlers.onPlayNext).toHaveBeenCalledWith(2);

    await user.click(
      screen.getByRole("button", { name: "More actions for Video C" }),
    );
    await user.click(within(screen.getByRole("menu")).getByText("Move to top"));
    expect(handlers.onMoveToTop).toHaveBeenCalledWith(2);

    await user.click(
      screen.getByRole("button", { name: "More actions for Video C" }),
    );
    await user.click(
      within(screen.getByRole("menu")).getByText("Remove from queue"),
    );
    expect(handlers.onRemove).toHaveBeenCalledWith(2);
  });

  it("clear empties the queue via onClear", async () => {
    const user = userEvent.setup();
    const handlers = renderHarness();
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(handlers.onClear).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/your queue is empty — add tracks from search results/i),
    ).toBeInTheDocument();
  });

  it("shows empty state when no items", () => {
    renderDrawer(buildHandlers(), EMPTY_QUEUE);
    expect(
      screen.getByText(/your queue is empty — add tracks from search results/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});

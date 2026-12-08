import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArtistPage } from "./ArtistPage";
import type { Channel, Video } from "../lib/types";

const channel: Channel = {
  id: "UCexample",
  title: "Lofi Girl",
  thumbnail: "https://img.youtube.com/vi/ch/mqdefault.jpg",
  description: "Beats to relax and study to.".repeat(4),
};

const items: Video[] = [
  {
    id: "v1",
    title: "Lo-fi Beats",
    channel: "Lofi Girl",
    thumbnail: "t1",
    duration: 225,
    channelId: "UCexample",
  },
  {
    id: "v2",
    title: "Midnight Study Session",
    channel: "Lofi Girl",
    thumbnail: "t2",
    duration: 3601,
    channelId: "UCexample",
  },
];

function jsonResponse(body: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body,
  } as Response;
}

function renderPage(overrides: Partial<Parameters<typeof ArtistPage>[0]> = {}) {
  const props = {
    channelId: "UCexample",
    onPlay: vi.fn(),
    onPlayAll: vi.fn(),
    onAddToQueue: vi.fn(),
    onSaveToPlaylist: vi.fn(),
    ...overrides,
  };
  const mocked = {
    onPlay: props.onPlay as ReturnType<typeof vi.fn>,
    onPlayAll: props.onPlayAll as ReturnType<typeof vi.fn>,
    onAddToQueue: props.onAddToQueue as ReturnType<typeof vi.fn>,
    onSaveToPlaylist: props.onSaveToPlaylist as ReturnType<typeof vi.fn>,
  };
  return {
    ...mocked,
    ...render(
      <MemoryRouter>
        <ArtistPage {...props} />
      </MemoryRouter>,
    ),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ArtistPage", () => {
  it("renders channel header", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ channel, items })),
    );
    const { container } = renderPage();

    const header = within(await screen.findByTestId("artist-header"));
    expect(header.getByText("Lofi Girl")).toBeInTheDocument();
    expect(header.getByText("— followers")).toBeInTheDocument();
    expect(header.getByRole("button", { name: "Follow" })).toBeInTheDocument();
    expect(header.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(header.getByRole("button", { name: "Shuffle" })).toBeInTheDocument();
    expect(header.getByAltText("")).toHaveAttribute("src", channel.thumbnail);
    expect(container.querySelector("[data-testid='uploads']")).toBeTruthy();
  });

  it("play all builds a queue from top tracks", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ channel, items })),
    );
    const { onPlayAll } = renderPage();

    await user.click(await screen.findByRole("button", { name: "Play" }));
    expect(onPlayAll).toHaveBeenCalledTimes(1);
    expect(onPlayAll).toHaveBeenCalledWith(items);
  });

  it("shuffle plays a shuffled queue", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ channel, items })),
    );
    const { onPlayAll } = renderPage();

    await user.click(await screen.findByRole("button", { name: "Shuffle" }));
    expect(onPlayAll).toHaveBeenCalledTimes(1);
    const called = onPlayAll.mock.calls[0][0] as Video[];
    expect(called).toHaveLength(items.length);
    expect(called.map((video) => video.id).sort()).toEqual(
      items.map((video) => video.id).sort(),
    );
  });

  it("follow button toggles (stub until F16)", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ channel, items })),
    );
    renderPage();

    const follow = await screen.findByRole("button", { name: "Follow" });
    await user.click(follow);
    expect(
      screen.getByRole("button", { name: "Following" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Following" }));
    expect(screen.getByRole("button", { name: "Follow" })).toBeInTheDocument();
  });

  it("shows error state on worker failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ error: { message: "Boom" } }, false, 502),
      ),
    );
    renderPage();

    expect(await screen.findByText("Boom")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("renders top tracks with actions", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ channel, items })),
    );
    const { onPlay, onAddToQueue, onSaveToPlaylist } = renderPage();

    const topTracks = within(await screen.findByTestId("top-tracks"));
    expect(topTracks.getByText("Lo-fi Beats")).toBeInTheDocument();
    expect(topTracks.getByText("3:45")).toBeInTheDocument();
    expect(topTracks.getByText("1:00:01")).toBeInTheDocument();

    await user.click(
      topTracks.getByRole("button", { name: "Play Lo-fi Beats" }),
    );
    expect(onPlay).toHaveBeenCalledWith(items[0]);

    await user.click(
      topTracks.getAllByRole("button", { name: "Add to queue" })[0],
    );
    expect(onAddToQueue).toHaveBeenCalledWith(items[0]);

    await user.click(
      topTracks.getAllByRole("button", { name: "Save to playlist" })[0],
    );
    expect(onSaveToPlaylist).toHaveBeenCalledWith(items[0]);
  });
});

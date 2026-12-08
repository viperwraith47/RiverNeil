import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { BROWSE_CATEGORIES } from "../lib/browse";
import type { BrowseRow, Video } from "../lib/types";
import { HomeView } from "./HomeView";

function video(id: string): Video {
  return { id, title: `Video ${id}`, channel: "Ch", thumbnail: "" };
}

function rowFor(slug: string): BrowseRow {
  return { category: slug, title: slug, videos: [video(`${slug}-1`)] };
}

const baseProps = {
  onPlay: vi.fn(),
  onAddToQueue: vi.fn(),
  onSaveToPlaylist: vi.fn(),
  onSeeAll: vi.fn(),
  onRetry: vi.fn(),
};

function renderHome(overrides: {
  rows?: BrowseRow[];
  loading?: boolean;
  errors?: Record<string, string>;
  recentVideos?: Video[];
  recentLoading?: boolean;
  followedVideos?: Video[];
  followedLoading?: boolean;
  followedError?: string | null;
}) {
  const props = {
    rows: BROWSE_CATEGORIES.map((category) => rowFor(category.slug)),
    loading: false,
    errors: {},
    recentVideos: [],
    recentLoading: false,
    followedVideos: [],
    followedLoading: false,
    followedError: null,
    ...overrides,
  };
  return render(
    <MemoryRouter>
      <HomeView {...baseProps} {...props} />
    </MemoryRouter>,
  );
}

describe("HomeView", () => {
  it("renders a row per category", () => {
    renderHome({});

    for (const category of BROWSE_CATEGORIES) {
      expect(
        screen.getByRole("heading", { name: category.title }),
      ).toBeInTheDocument();
    }
    expect(screen.getAllByTestId("video-card")).toHaveLength(
      BROWSE_CATEGORIES.length,
    );
  });

  it("renders skeletons while loading", () => {
    renderHome({ rows: [], loading: true });
    expect(screen.getAllByTestId("browse-skeleton").length).toBeGreaterThan(0);
  });

  it("see all navigates to the category grid", async () => {
    const user = userEvent.setup();
    renderHome({});

    const seeAllButtons = screen.getAllByRole("button", { name: /see all/i });
    await user.click(seeAllButtons[0]);
    expect(baseProps.onSeeAll).toHaveBeenCalledWith("chill");
  });

  it("renders an error row with retry", async () => {
    const user = userEvent.setup();
    renderHome({ errors: { chill: "Browse failed." } });

    expect(screen.getByText("Browse failed.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(baseProps.onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders followed-artists row when follows exist", () => {
    renderHome({ followedVideos: [video("f1")] });
    expect(screen.getByTestId("followed-artists-row")).toBeInTheDocument();
    expect(
      screen.getByText("New from artists you follow"),
    ).toBeInTheDocument();
    expect(screen.getByText("Video f1")).toBeInTheDocument();
  });

  it("hides the row when none are followed", () => {
    renderHome({});
    expect(
      screen.queryByTestId("followed-artists-row"),
    ).not.toBeInTheDocument();
  });
});

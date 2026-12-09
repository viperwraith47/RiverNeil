import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("./api/youtube", () => ({
  isDemoMode: false,
  searchVideos: vi.fn(async () => []),
  discoverVideos: vi.fn(async () => []),
  fetchSuggestions: vi.fn(async () => ({ videos: [], channels: [] })),
  fetchBrowse: vi.fn(async (category: string) => ({
    category,
    title: "Chill",
    videos: [],
  })),
  fetchChannel: vi.fn(async () => ({ channel: null, items: [] })),
  fetchRelated: vi.fn(async () => []),
  loadYouTubeIframeApi: vi.fn(() => new Promise(() => {})),
}));

function matchMediaStub(query: string) {
  return {
    matches: true,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  };
}

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  window.matchMedia = vi.fn().mockImplementation(matchMediaStub);
});

function renderApp() {
  return render(<App />);
}

describe("App", () => {
  it("renders the left rail with primary nav items", () => {
    renderApp();
    const rail = screen.getByLabelText("Primary");
    expect(
      within(rail).getByRole("button", { name: "Home" }),
    ).toBeInTheDocument();
    expect(
      within(rail).getByRole("button", { name: "Discover" }),
    ).toBeInTheDocument();
    expect(
      within(rail).getByRole("button", { name: "Your Library" }),
    ).toBeInTheDocument();
    expect(
      within(rail).getByRole("button", { name: "Liked Songs" }),
    ).toBeInTheDocument();
    expect(within(rail).queryByRole("button", { name: "Search" })).toBeNull();
  });

  it("highlights the active view", async () => {
    const user = userEvent.setup();
    renderApp();
    const rail = screen.getByLabelText("Primary");
    const discoverItem = within(rail).getByRole("button", { name: "Discover" });
    await user.click(discoverItem);
    expect(discoverItem).toHaveClass("Mui-selected");
    expect(
      await screen.findByText(/nothing to discover right now/i),
    ).toBeInTheDocument();
  });

  it("navigates between views without a full reload", async () => {
    const user = userEvent.setup();
    renderApp();
    const rail = screen.getByLabelText("Primary");

    await user.click(within(rail).getByRole("button", { name: "Discover" }));
    expect(window.location.pathname).toBe("/discover");
    expect(
      await screen.findByText(/nothing to discover right now/i),
    ).toBeInTheDocument();

    await user.click(
      within(screen.getByLabelText("Primary")).getByRole("button", {
        name: "Your Library",
      }),
    );
    expect(window.location.pathname).toBe("/playlists");
    expect(
      await screen.findByText(/save a track from search/i),
    ).toBeInTheDocument();
  });
});

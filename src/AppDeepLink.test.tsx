import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { Playlist } from "./lib/types";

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

vi.mock("./api/supabase", () => {
  const publicPlaylist = {
    id: "pub1",
    name: "Public Mix",
    is_public: true,
    created_at: "2026-12-01T00:00:00.000Z",
    playlist_items: [
      {
        id: "item-1",
        playlist_id: "pub1",
        video_id: "v1",
        title: "Track One",
        channel: "Artist",
        thumbnail: "",
        duration: 120,
        position: 0,
        added_at: "2026-12-01T00:00:00.000Z",
      },
    ],
  };

  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null } })),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
      },
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn((_column: string, id: string) => ({
            maybeSingle: vi.fn(async () =>
              id === "pub1"
                ? { data: publicPlaylist, error: null }
                : { data: null, error: null },
            ),
          })),
        })),
      })),
    },
  };
});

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

const seededPlaylist: Playlist = {
  id: "p1",
  name: "My Mix",
  createdAt: Date.now(),
  items: [
    {
      id: "v1",
      title: "Track One",
      channel: "Artist",
      thumbnail: "",
      duration: 120,
    },
  ],
};

beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation(matchMediaStub);
  window.localStorage.clear();
});

function renderAppAt(path: string) {
  window.history.replaceState({}, "", path);
  return render(<App />);
}

describe("App deep links", () => {
  it("deep-link /playlist/:id renders the playlist page for the owner", () => {
    window.localStorage.setItem(
      "riverneil:playlists",
      JSON.stringify([seededPlaylist]),
    );
    renderAppAt("/playlist/p1");
    expect(screen.getAllByText("My Mix").length).toBeGreaterThan(0);
    expect(screen.getByText("Track One")).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Play" }).length,
    ).toBeGreaterThan(0);
  });

  it("shows a login prompt for non-owners", async () => {
    renderAppAt("/playlist/missing");
    expect(
      await screen.findByText("This playlist is private"),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/log in to view your playlists/i),
    ).toBeInTheDocument();
  });

  it("renders a public shared playlist read-only", async () => {
    renderAppAt("/playlist/pub1");
    expect(await screen.findByText("Public Mix")).toBeInTheDocument();
    expect(screen.getByText("Track One")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete" }),
    ).not.toBeInTheDocument();
  });
});

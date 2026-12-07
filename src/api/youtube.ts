import { DEMO_CATALOG } from "../lib/sampleData";
import type { Video } from "../lib/types";

export const isDemoMode = import.meta.env.VITE_DEMO_MODE === "true";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(
  /\/$/,
  "",
);
const SEARCH_ENDPOINT = `${API_BASE_URL}/api/search`;
const DISCOVER_ENDPOINT = `${API_BASE_URL}/api/discover`;

const YT_IFRAME_SRC = "https://www.youtube.com/iframe_api";

let iframeApiPromise: Promise<void> | null = null;

export function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT) return Promise.resolve();
  if (!iframeApiPromise) {
    iframeApiPromise = new Promise((resolve) => {
      window.onYouTubeIframeAPIReady = () => resolve();
      const script = document.createElement("script");
      script.src = YT_IFRAME_SRC;
      document.head.appendChild(script);
    });
  }
  return iframeApiPromise;
}

export async function searchVideos(query: string): Promise<Video[]> {
  if (isDemoMode) return searchDemoCatalog(query);

  const url = new URL(SEARCH_ENDPOINT, window.location.origin);
  url.searchParams.set("q", query);
  url.searchParams.set("maxResults", "24");

  const response = await fetch(url);
  if (!response.ok) {
    let message = `Search failed (${response.status})`;
    try {
      const body = (await response.json()) as {
        error?: { message?: string };
      };
      if (body.error?.message) message = body.error.message;
    } catch {
      // Non-JSON error body; keep the generic message.
    }
    throw new Error(message);
  }
  const data = (await response.json()) as { items?: Video[] };
  return data.items ?? [];
}

export async function discoverVideos(): Promise<Video[]> {
  if (isDemoMode) return discoverDemoCatalog();

  const url = new URL(DISCOVER_ENDPOINT, window.location.origin);
  url.searchParams.set("maxResults", "24");

  const response = await fetch(url);
  if (!response.ok) {
    let message = `Discover failed (${response.status})`;
    try {
      const body = (await response.json()) as {
        error?: { message?: string };
      };
      if (body.error?.message) message = body.error.message;
    } catch {
      // Non-JSON error body; keep the generic message.
    }
    throw new Error(message);
  }
  const data = (await response.json()) as { items?: Video[] };
  return data.items ?? [];
}

function searchDemoCatalog(query: string): Video[] {
  const normalized = query.toLowerCase();
  return DEMO_CATALOG.filter(
    (video) =>
      video.title.toLowerCase().includes(normalized) ||
      video.channel.toLowerCase().includes(normalized),
  ).slice(0, 24);
}

function discoverDemoCatalog(): Video[] {
  // Deterministic pseudo-shuffle so the Discover grid reads differently
  // from search results while staying stable across renders.
  const even = DEMO_CATALOG.filter((_, index) => index % 2 === 0);
  const odd = DEMO_CATALOG.filter((_, index) => index % 2 === 1);
  return [...even, ...odd].slice(0, 12);
}

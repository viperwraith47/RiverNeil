import { DEMO_CATALOG } from "../lib/sampleData";
import { BROWSE_CATEGORIES } from "../lib/browse";
import type { BrowseRow, Channel, SearchSuggestion, Video } from "../lib/types";

export const isDemoMode = import.meta.env.VITE_DEMO_MODE === "true";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(
  /\/$/,
  "",
);
const SEARCH_ENDPOINT = `${API_BASE_URL}/api/search`;
const DISCOVER_ENDPOINT = `${API_BASE_URL}/api/discover`;
const SUGGEST_ENDPOINT = `${API_BASE_URL}/api/suggest`;
const BROWSE_ENDPOINT = `${API_BASE_URL}/api/browse`;
const CHANNEL_ENDPOINT = `${API_BASE_URL}/api/channel`;
const RELATED_ENDPOINT = `${API_BASE_URL}/api/related`;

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

async function getJson<T>(url: URL, label: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    let message = `${label} failed (${response.status})`;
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
  return (await response.json()) as T;
}

export async function fetchSuggestions(
  query: string,
): Promise<SearchSuggestion> {
  if (isDemoMode) return suggestDemoCatalog(query);
  const url = new URL(SUGGEST_ENDPOINT, window.location.origin);
  url.searchParams.set("q", query);
  return getJson<SearchSuggestion>(url, "Suggestions");
}

export async function fetchBrowse(category: string): Promise<BrowseRow> {
  if (isDemoMode) return browseDemoCatalog(category);
  const url = new URL(BROWSE_ENDPOINT, window.location.origin);
  url.searchParams.set("category", category);
  const data = await getJson<{ category: string; items?: Video[] }>(
    url,
    "Browse",
  );
  return { category: data.category, title: category, videos: data.items ?? [] };
}

export async function fetchChannel(
  channelId: string,
): Promise<{ channel: Channel; items: Video[] }> {
  if (isDemoMode) return channelDemoCatalog(channelId);
  const url = new URL(CHANNEL_ENDPOINT, window.location.origin);
  url.searchParams.set("channelId", channelId);
  url.searchParams.set("maxResults", "24");
  return getJson<{ channel: Channel; items: Video[] }>(url, "Channel");
}

export async function fetchRelated(
  videoId: string,
  fallbackQuery?: string,
): Promise<Video[]> {
  if (isDemoMode) return relatedDemoCatalog(videoId);
  const url = new URL(RELATED_ENDPOINT, window.location.origin);
  url.searchParams.set("videoId", videoId);
  url.searchParams.set("maxResults", "12");
  if (fallbackQuery) url.searchParams.set("q", fallbackQuery);
  const data = await getJson<{ items?: Video[] }>(url, "Related");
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

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function demoChannels(): Channel[] {
  const seen = new Map<string, Channel>();
  for (const video of DEMO_CATALOG) {
    if (!video.channel || seen.has(video.channel)) continue;
    seen.set(video.channel, {
      id: `channel-${slugify(video.channel)}`,
      title: video.channel,
      thumbnail: video.thumbnail,
    });
  }
  return [...seen.values()];
}

function suggestDemoCatalog(query: string): SearchSuggestion {
  const normalized = query.toLowerCase();
  const videos = DEMO_CATALOG.filter(
    (video) =>
      video.title.toLowerCase().includes(normalized) ||
      video.channel.toLowerCase().includes(normalized),
  ).slice(0, 5);
  const channels = demoChannels()
    .filter((channel) => channel.title.toLowerCase().includes(normalized))
    .slice(0, 3);
  return { videos, channels };
}

function browseDemoCatalog(category: string): BrowseRow {
  const meta = BROWSE_CATEGORIES.find(
    (candidate) => candidate.slug === category,
  );
  if (!meta) throw new Error(`Unknown category: ${category}`);
  const offset = BROWSE_CATEGORIES.findIndex(
    (candidate) => candidate.slug === category,
  );
  const videos = DEMO_CATALOG.filter((_, index) => (index + offset) % 3 === 0)
    .slice(0, 8)
    .map((video) => ({ ...video }));
  return { category, title: meta.title, videos };
}

function channelDemoCatalog(channelId: string): {
  channel: Channel;
  items: Video[];
} {
  const channel = demoChannels().find(
    (candidate) => candidate.id === channelId,
  );
  if (!channel) throw new Error("Channel not found");
  const items = DEMO_CATALOG.filter((video) => video.channel === channel.title);
  return { channel, items };
}

function relatedDemoCatalog(videoId: string): Video[] {
  return DEMO_CATALOG.filter((video) => video.id !== videoId).slice(0, 6);
}

export interface Video {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration?: number;
}

interface YouTubeSearchResponse {
  items?: Array<{
    id?: { videoId?: string };
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: {
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
  }>;
}

interface YouTubeVideoResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: {
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
    contentDetails?: { duration?: string };
  }>;
}

export function buildUpstreamUrl(
  query: string,
  maxResults: number,
  apiKey?: string,
): URL {
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("q", query);
  url.searchParams.set("maxResults", String(maxResults));
  if (apiKey) url.searchParams.set("key", apiKey);
  return url;
}

export function buildPopularUrl(maxResults: number, apiKey?: string): URL {
  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "snippet,contentDetails");
  url.searchParams.set("chart", "mostPopular");
  url.searchParams.set("videoCategoryId", "10");
  url.searchParams.set("maxResults", String(maxResults));
  if (apiKey) url.searchParams.set("key", apiKey);
  return url;
}

export function parseIsoDuration(duration?: string): number | undefined {
  if (!duration) return undefined;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration);
  if (!match) return undefined;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function mapSearchItems(data: YouTubeSearchResponse): Video[] {
  return (data.items ?? [])
    .map((item) => ({
      id: item.id?.videoId ?? "",
      title: item.snippet?.title ?? "Untitled",
      channel: item.snippet?.channelTitle ?? "",
      thumbnail:
        item.snippet?.thumbnails?.medium?.url ??
        item.snippet?.thumbnails?.default?.url ??
        "",
    }))
    .filter((video) => video.id !== "");
}

export function mapPopularItems(data: YouTubeVideoResponse): Video[] {
  return (data.items ?? [])
    .map((item) => ({
      id: item.id ?? "",
      title: item.snippet?.title ?? "Untitled",
      channel: item.snippet?.channelTitle ?? "",
      thumbnail:
        item.snippet?.thumbnails?.medium?.url ??
        item.snippet?.thumbnails?.default?.url ??
        "",
      duration: parseIsoDuration(item.contentDetails?.duration),
    }))
    .filter((video) => video.id !== "");
}

export function extractUpstreamError(data: unknown, status: number): string {
  if (typeof data === "object" && data !== null) {
    const error = (
      data as {
        error?: { message?: string; errors?: Array<{ reason?: string }> };
      }
    ).error;
    if (error?.message) {
      const reason = error.errors?.[0]?.reason;
      return reason ? `${error.message} (${reason})` : error.message;
    }
  }
  return `YouTube API error (${status})`;
}

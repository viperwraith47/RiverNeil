export interface Video {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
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

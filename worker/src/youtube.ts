export interface Video {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration?: number;
  channelId?: string;
}

export interface Channel {
  id: string;
  title: string;
  thumbnail: string;
  description?: string;
}

export interface YouTubeSearchResponse {
  items?: Array<{
    id?: { videoId?: string };
    snippet?: {
      title?: string;
      channelTitle?: string;
      channelId?: string;
      thumbnails?: {
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
  }>;
}

export interface YouTubeVideoResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      channelId?: string;
      thumbnails?: {
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
    contentDetails?: { duration?: string };
  }>;
}

export interface YouTubeChannelResponse {
  items?: Array<{
    id?: string | { channelId?: string };
    snippet?: {
      title?: string;
      description?: string;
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
  type = "video",
): URL {
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", type);
  url.searchParams.set("q", query);
  url.searchParams.set("maxResults", String(maxResults));
  if (apiKey) url.searchParams.set("key", apiKey);
  return url;
}

export function buildRelatedUrl(
  videoId: string,
  maxResults: number,
  apiKey?: string,
): URL {
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("relatedToVideoId", videoId);
  url.searchParams.set("maxResults", String(maxResults));
  if (apiKey) url.searchParams.set("key", apiKey);
  return url;
}

export function buildChannelVideosUrl(
  channelId: string,
  maxResults: number,
  apiKey?: string,
): URL {
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("channelId", channelId);
  url.searchParams.set("order", "date");
  url.searchParams.set("maxResults", String(maxResults));
  if (apiKey) url.searchParams.set("key", apiKey);
  return url;
}

export function buildChannelInfoUrl(channelId: string, apiKey?: string): URL {
  const url = new URL("https://www.googleapis.com/youtube/v3/channels");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("id", channelId);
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

export function buildVideosByIdUrl(videoIds: string[], apiKey?: string): URL {
  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "snippet,contentDetails");
  url.searchParams.set("id", videoIds.join(","));
  url.searchParams.set("maxResults", String(Math.min(videoIds.length, 50)));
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
    .map((item) => {
      const video: Video = {
        id: item.id?.videoId ?? "",
        title: item.snippet?.title ?? "Untitled",
        channel: item.snippet?.channelTitle ?? "",
        thumbnail:
          item.snippet?.thumbnails?.medium?.url ??
          item.snippet?.thumbnails?.default?.url ??
          "",
      };
      if (item.snippet?.channelId) video.channelId = item.snippet.channelId;
      return video;
    })
    .filter((video) => video.id !== "");
}

export function mapPopularItems(data: YouTubeVideoResponse): Video[] {
  return (data.items ?? [])
    .map((item) => {
      const video: Video = {
        id: item.id ?? "",
        title: item.snippet?.title ?? "Untitled",
        channel: item.snippet?.channelTitle ?? "",
        thumbnail:
          item.snippet?.thumbnails?.medium?.url ??
          item.snippet?.thumbnails?.default?.url ??
          "",
        duration: parseIsoDuration(item.contentDetails?.duration),
      };
      if (item.snippet?.channelId) video.channelId = item.snippet.channelId;
      return video;
    })
    .filter((video) => video.id !== "");
}

export function mapChannelItems(data: YouTubeChannelResponse): Channel[] {
  return (data.items ?? [])
    .map((item) => {
      const id =
        typeof item.id === "string" ? item.id : (item.id?.channelId ?? "");
      return {
        id,
        title: item.snippet?.title ?? "Untitled channel",
        thumbnail:
          item.snippet?.thumbnails?.medium?.url ??
          item.snippet?.thumbnails?.default?.url ??
          "",
        description: item.snippet?.description,
      };
    })
    .filter((channel) => channel.id !== "");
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

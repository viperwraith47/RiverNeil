import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useFollowedFeed } from "./useFollowedFeed";

vi.mock("../api/youtube", () => ({
  isDemoMode: false,
  fetchChannel: vi.fn(async (channelId: string) => {
    if (channelId === "channel-synthetic") {
      return {
        channel: { id: channelId, title: "", thumbnail: "" },
        items: [],
      };
    }
    return {
      channel: { id: channelId, title: "Real Channel", thumbnail: "" },
      items: [
        {
          id: "video-1",
          title: "Track One",
          channel: "Real Channel",
          thumbnail: "",
        },
      ],
    };
  }),
}));

describe("useFollowedFeed", () => {
  it("skips synthetic demo-mode channel ids when not in demo mode", async () => {
    const { result } = renderHook(() =>
      useFollowedFeed([
        { id: "UCreal12345678901234567890", title: "Real", thumbnail: "" },
        { id: "channel-synthetic", title: "Synthetic", thumbnail: "" },
      ]),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(result.current.videos).toHaveLength(1);
    expect(result.current.videos[0].id).toBe("video-1");
  });
});

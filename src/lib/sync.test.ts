import { describe, expect, it } from "vitest";
import { mapRowsToPlaylists, mergeLocalIntoCloud } from "./sync";
import type { Playlist, PlaylistRow } from "./types";

const localPlaylist = (name: string): Playlist => ({
  id: `local-${name}`,
  name,
  createdAt: 1,
  items: [],
});

const cloudPlaylist = (name: string): Playlist => ({
  id: `cloud-${name}`,
  name,
  createdAt: 2,
  items: [],
});

describe("mergeLocalIntoCloud", () => {
  it("uploads local playlists that have no cloud counterpart", () => {
    const plan = mergeLocalIntoCloud(
      [localPlaylist("Chill"), localPlaylist("Workout")],
      [cloudPlaylist("Chill")],
    );

    expect(plan.toCreate).toEqual([localPlaylist("Workout")]);
    expect(plan.merged.map((p) => p.name)).toEqual(["Chill", "Workout"]);
  });

  it("keeps cloud playlists when names collide", () => {
    const plan = mergeLocalIntoCloud(
      [localPlaylist("Chill")],
      [cloudPlaylist("Chill")],
    );

    expect(plan.toCreate).toEqual([]);
    expect(plan.merged).toEqual([cloudPlaylist("Chill")]);
  });

  it("matches names case-insensitively", () => {
    const plan = mergeLocalIntoCloud(
      [localPlaylist("chill")],
      [cloudPlaylist("Chill")],
    );

    expect(plan.toCreate).toEqual([]);
  });

  it("handles empty inputs", () => {
    expect(mergeLocalIntoCloud([], [])).toEqual({ toCreate: [], merged: [] });
    expect(mergeLocalIntoCloud([localPlaylist("A")], []).merged).toHaveLength(
      1,
    );
  });
});

describe("mapRowsToPlaylists", () => {
  it("maps nested items sorted by position", () => {
    const rows: PlaylistRow[] = [
      {
        id: "pl-1",
        owner_id: "user-1",
        name: "Roadtrip",
        is_public: false,
        created_at: "2026-01-01T00:00:00Z",
        playlist_items: [
          {
            id: "item-2",
            playlist_id: "pl-1",
            video_id: "vid-2",
            title: "Second",
            channel: "B",
            thumbnail: "thumb-2",
            duration: null,
            position: 1,
            added_at: "2026-01-02T00:00:00Z",
          },
          {
            id: "item-1",
            playlist_id: "pl-1",
            video_id: "vid-1",
            title: "First",
            channel: "A",
            thumbnail: "thumb-1",
            duration: 180,
            position: 0,
            added_at: "2026-01-01T00:00:00Z",
          },
        ],
      },
    ];

    expect(mapRowsToPlaylists(rows)).toEqual([
      {
        id: "pl-1",
        name: "Roadtrip",
        createdAt: Date.parse("2026-01-01T00:00:00Z"),
        isPublic: false,
        items: [
          {
            id: "vid-1",
            title: "First",
            channel: "A",
            thumbnail: "thumb-1",
            duration: 180,
          },
          {
            id: "vid-2",
            title: "Second",
            channel: "B",
            thumbnail: "thumb-2",
          },
        ],
      },
    ]);
  });
});

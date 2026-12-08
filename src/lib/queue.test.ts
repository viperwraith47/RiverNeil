import { describe, expect, it } from "vitest";
import type { QueueState, Video } from "./types";
import {
  autoplayQueue,
  currentVideo,
  enqueueMany,
  insertNext,
  moveToTop,
  playNext,
  reorder,
} from "./queue";

function video(id: string): Video {
  return { id, title: `Video ${id}`, channel: "Channel", thumbnail: "" };
}

function queueWith(items: string[], currentIndex: number): QueueState {
  return { items: items.map(video), currentIndex };
}

describe("queue reorder", () => {
  it("reorder keeps the current video current", () => {
    const state = queueWith(["a", "b", "c", "d"], 2);
    const next = reorder(state, 0, 3);
    expect(next.items.map((item) => item.id)).toEqual(["b", "c", "d", "a"]);
    expect(currentVideo(next)?.id).toBe("c");
    expect(next.currentIndex).toBe(1);
  });

  it("reorder keeps the current video current when moving down", () => {
    const state = queueWith(["a", "b", "c", "d"], 2);
    const next = reorder(state, 3, 0);
    expect(next.items.map((item) => item.id)).toEqual(["d", "a", "b", "c"]);
    expect(currentVideo(next)?.id).toBe("c");
    expect(next.currentIndex).toBe(3);
  });

  it("reorder to top updates indices as expected", () => {
    const state = queueWith(["a", "b", "c", "d"], 2);
    const next = moveToTop(state, 3);
    expect(next.items.map((item) => item.id)).toEqual(["d", "a", "b", "c"]);
    expect(currentVideo(next)?.id).toBe("c");
    expect(next.currentIndex).toBe(3);
  });

  it("playNext inserts immediately after the current video", () => {
    const state = queueWith(["a", "b", "c", "d"], 1);
    const next = playNext(state, 3);
    expect(next.items.map((item) => item.id)).toEqual(["a", "b", "d", "c"]);
    expect(next.currentIndex).toBe(1);
  });

  it("playNext appends when nothing is playing", () => {
    const state = queueWith(["a", "b", "c"], -1);
    const next = playNext(state, 0);
    expect(next.items.map((item) => item.id)).toEqual(["b", "c", "a"]);
    expect(next.currentIndex).toBe(-1);
  });

  it("reorder ignores out-of-range indices", () => {
    const state = queueWith(["a", "b", "c"], 0);
    expect(reorder(state, -1, 2)).toBe(state);
    expect(reorder(state, 0, 3)).toBe(state);
    expect(reorder(state, 1, 1)).toBe(state);
  });

  it("reorder does not duplicate or drop items", () => {
    const state = queueWith(["a", "b", "c", "d"], 3);
    const next = reorder(state, 1, 3);
    expect(next.items.map((item) => item.id)).toEqual(["a", "c", "d", "b"]);
    expect(next.currentIndex).toBe(2);
  });
});

describe("queue enqueueMany", () => {
  it("appends videos in order", () => {
    const state = queueWith(["a", "b"], 1);
    const next = enqueueMany(state, [video("c"), video("d")]);
    expect(next.items.map((item) => item.id)).toEqual(["a", "b", "c", "d"]);
    expect(next.currentIndex).toBe(1);
  });

  it("skips videos already in the queue", () => {
    const state = queueWith(["a", "b"], 0);
    const next = enqueueMany(state, [video("a"), video("c"), video("b")]);
    expect(next.items.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("returns the same state when nothing new is added", () => {
    const state = queueWith(["a"], 0);
    expect(enqueueMany(state, [video("a")])).toBe(state);
  });
});

describe("queue insertNext", () => {
  it("inserts immediately after the current video", () => {
    const state = queueWith(["a", "b", "c"], 1);
    const next = insertNext(state, video("d"));
    expect(next.items.map((item) => item.id)).toEqual(["a", "b", "d", "c"]);
    expect(next.currentIndex).toBe(1);
  });

  it("appends when nothing is playing", () => {
    const state = queueWith(["a", "b"], -1);
    const next = insertNext(state, video("c"));
    expect(next.items.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(next.currentIndex).toBe(-1);
  });

  it("does not duplicate an existing video", () => {
    const state = queueWith(["a", "b"], 0);
    expect(insertNext(state, video("a"))).toBe(state);
  });
});

describe("queue autoplayQueue", () => {
  it("appends related videos and plays the first one after the queue ends", () => {
    const state = queueWith(["a", "b"], -1);
    const next = autoplayQueue(state, [video("r1"), video("r2")]);
    expect(next.items.map((item) => item.id)).toEqual(["a", "b", "r1", "r2"]);
    expect(next.currentIndex).toBe(2);
    expect(currentVideo(next)?.id).toBe("r1");
  });

  it("does nothing while a video is playing", () => {
    const state = queueWith(["a", "b"], 1);
    expect(autoplayQueue(state, [video("r1")])).toBe(state);
  });

  it("does nothing when there are no new videos", () => {
    const state = queueWith(["a"], -1);
    expect(autoplayQueue(state, [video("a")])).toBe(state);
  });

  it("does nothing with an empty related list", () => {
    const state = queueWith(["a"], -1);
    expect(autoplayQueue(state, [])).toBe(state);
  });
});

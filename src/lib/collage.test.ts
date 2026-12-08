import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCollageUrl } from "./collage";

interface FakeContext {
  fillStyle: string;
  fillRect: ReturnType<typeof vi.fn>;
  beginPath: ReturnType<typeof vi.fn>;
  arc: ReturnType<typeof vi.fn>;
  fill: ReturnType<typeof vi.fn>;
  drawImage: ReturnType<typeof vi.fn>;
}

function createFakeContext(): FakeContext {
  return {
    fillStyle: "",
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    drawImage: vi.fn(),
  };
}

function fakeImageLoader() {
  return vi.fn(async () => {
    const image = new Image();
    Object.defineProperty(image, "width", { value: 320 });
    Object.defineProperty(image, "height", { value: 180 });
    return image;
  });
}

function thumbnails(count: number): { thumbnail: string }[] {
  return Array.from({ length: count }, (_, index) => ({
    thumbnail: `https://example.com/thumb-${index}.jpg`,
  }));
}

describe("buildCollageUrl", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds a 3x3 canvas from up to 9 thumbnails", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/jpeg;base64,x",
    );
    const context = createFakeContext();
    const loader = fakeImageLoader();

    const url = await buildCollageUrl("pl-1", thumbnails(9), {
      imageLoader: loader,
      contextFactory: () => context as unknown as CanvasRenderingContext2D,
    });

    expect(url).toBe("data:image/jpeg;base64,x");
    expect(loader).toHaveBeenCalledTimes(9);
    expect(context.drawImage).toHaveBeenCalledTimes(9);
    expect(context.fillRect).toHaveBeenCalledTimes(1); // background only
  });

  it("draws only the items present when fewer than 9", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/jpeg;base64,y",
    );
    const context = createFakeContext();
    const loader = fakeImageLoader();

    await buildCollageUrl("pl-2", thumbnails(4), {
      imageLoader: loader,
      contextFactory: () => context as unknown as CanvasRenderingContext2D,
    });

    expect(loader).toHaveBeenCalledTimes(4);
    expect(context.drawImage).toHaveBeenCalledTimes(4);
  });

  it("falls back to placeholder for empty playlists", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/jpeg;base64,z",
    );
    const context = createFakeContext();
    const loader = fakeImageLoader();

    const url = await buildCollageUrl("pl-3", [], {
      imageLoader: loader,
      contextFactory: () => context as unknown as CanvasRenderingContext2D,
    });

    expect(url).toBe("data:image/jpeg;base64,z");
    expect(loader).not.toHaveBeenCalled();
    expect(context.drawImage).not.toHaveBeenCalled();
    expect(context.beginPath).toHaveBeenCalled();
    expect(context.arc).toHaveBeenCalled();
  });

  it("caches identical collage output per playlist", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/jpeg;base64,cache",
    );
    const context = createFakeContext();
    const loader = fakeImageLoader();

    const options = {
      imageLoader: loader,
      contextFactory: () => context as unknown as CanvasRenderingContext2D,
    };

    const first = await buildCollageUrl("pl-4", thumbnails(3), options);
    const second = await buildCollageUrl("pl-4", thumbnails(3), options);

    expect(first).toBe(second);
    expect(loader).toHaveBeenCalledTimes(3);
    expect(context.drawImage).toHaveBeenCalledTimes(3);
  });
});

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ARTWORK_FALLBACK, useArtworkColor } from "./useArtworkColor";

class MockImage {
  crossOrigin = "";
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  src = "";
}

class StubImage extends MockImage {
  static last: MockImage | null = null;

  constructor() {
    super();
    StubImage.last = this;
  }
}

vi.stubGlobal("Image", StubImage);

function fakeContext(data: Uint8ClampedArray) {
  return {
    drawImage: vi.fn(),
    getImageData: vi.fn().mockReturnValue({ data }),
  };
}

describe("useArtworkColor", () => {
  afterEach(() => {
    StubImage.last = null;
    vi.restoreAllMocks();
  });

  it("falls back when there is no source", () => {
    const { result } = renderHook(() => useArtworkColor(null));
    expect(result.current).toBe(ARTWORK_FALLBACK);
  });

  it("falls back when the image cannot be loaded", () => {
    const { result } = renderHook(() => useArtworkColor("https://x/fail"));
    expect(result.current).toBe(ARTWORK_FALLBACK);
    act(() => {
      StubImage.last?.onerror?.();
    });
    expect(result.current).toBe(ARTWORK_FALLBACK);
  });

  it("falls back when canvas or pixel data is unavailable", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const { result } = renderHook(() =>
      useArtworkColor("https://x/no-canvas"),
    );
    await act(async () => {
      StubImage.last?.onload?.();
    });
    expect(result.current).toBe(ARTWORK_FALLBACK);
  });

  it("resolves an average color from a mocked thumbnail", async () => {
    const data = new Uint8ClampedArray(
      Array.from({ length: 16 * 16 * 4 }, (_, index) => {
        if (index % 4 === 3) return 255;
        return index % 4 === 0 ? 200 : index % 4 === 1 ? 100 : 50;
      }),
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      fakeContext(data) as unknown as CanvasRenderingContext2D,
    );
    const { result } = renderHook(() => useArtworkColor("https://x/ok"));
    await act(async () => {
      StubImage.last?.onload?.();
    });
    expect(result.current).toBe("rgb(200, 100, 50)");
  });
});

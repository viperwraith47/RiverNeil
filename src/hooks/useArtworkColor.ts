import { useEffect, useState } from "react";

export const ARTWORK_FALLBACK = "rgb(28, 26, 24)";

export function withAlpha(rgb: string, alpha: number): string {
  const match = rgb.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  if (!match) return rgb;
  return `rgba(${match[1]}, ${match[2]}, ${match[3]}, ${alpha})`;
}

const cache = new Map<string, string>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    image.src = src;
  });
}

function sampleAverageColor(image: HTMLImageElement): string | null {
  const canvas = document.createElement("canvas");
  const size = 16;
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, size, size);

  let data: Uint8ClampedArray;
  try {
    data = context.getImageData(0, 0, size, size).data;
  } catch {
    return null;
  }

  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 125) continue;
    red += data[i];
    green += data[i + 1];
    blue += data[i + 2];
    count += 1;
  }
  if (count === 0) return null;

  return `rgb(${Math.round(red / count)}, ${Math.round(
    green / count,
  )}, ${Math.round(blue / count)})`;
}

/**
 * Resolves a dominant color from artwork (a YouTube thumbnail) so surfaces
 * can be tinted to match the music. Falls back to the paper surface color
 * when the image cannot be read (network failure, tainted canvas, or no
 * canvas support). Results are cached per source URL.
 */
export function useArtworkColor(src?: string | null): string {
  const [color, setColor] = useState<string>(() =>
    src ? (cache.get(src) ?? ARTWORK_FALLBACK) : ARTWORK_FALLBACK,
  );

  useEffect(() => {
    if (!src) {
      setColor(ARTWORK_FALLBACK);
      return;
    }
    const cached = cache.get(src);
    if (cached) {
      setColor(cached);
      return;
    }
    let active = true;
    void loadImage(src)
      .then(sampleAverageColor)
      .catch(() => null)
      .then((resolved) => {
        const value = resolved ?? ARTWORK_FALLBACK;
        cache.set(src, value);
        if (active) setColor(value);
      });
    return () => {
      active = false;
    };
  }, [src]);

  return color;
}

export interface CollageItem {
  thumbnail: string;
}

export interface CollageOptions {
  size?: number;
  imageLoader?: (src: string) => Promise<HTMLImageElement>;
  contextFactory?: (
    canvas: HTMLCanvasElement,
  ) => CanvasRenderingContext2D | null;
}

const DEFAULT_SIZE = 300;
const GRID = 3;
const MAX_ITEMS = GRID * GRID;
const FALLBACK_COLOR = "#181818";

const cache = new Map<string, Promise<string>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    image.src = src;
  });
}

function drawPlaceholder(
  context: CanvasRenderingContext2D,
  size: number,
): void {
  context.fillStyle = FALLBACK_COLOR;
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#1db954";
  context.beginPath();
  context.arc(size / 2, size / 2, size * 0.16, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#121212";
  context.beginPath();
  context.arc(size / 2, size / 2, size * 0.08, 0, Math.PI * 2);
  context.fill();
}

function drawCoverFit(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  cell: number,
): void {
  const scale = Math.max(cell / image.width, cell / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(
    image,
    x + (cell - width) / 2,
    y + (cell - height) / 2,
    width,
    height,
  );
}

function cacheKey(playlistId: string, items: CollageItem[]): string {
  const fingerprints = items
    .slice(0, MAX_ITEMS)
    .map((item) => item.thumbnail)
    .join("|");
  return `${playlistId}|${fingerprints}`;
}

/**
 * Composites up to 9 thumbnails into a 3×3 cover collage (or a branded
 * placeholder for empty playlists). Results are cached per playlist + item
 * set, keyed by the thumbnail URLs.
 */
export function buildCollageUrl(
  playlistId: string,
  items: CollageItem[],
  options: CollageOptions = {},
): Promise<string> {
  const key = cacheKey(playlistId, items);
  const cached = cache.get(key);
  if (cached) return cached;

  const promise = renderCollage(items, options);
  cache.set(key, promise);
  return promise;
}

async function renderCollage(
  items: CollageItem[],
  options: CollageOptions,
): Promise<string> {
  const size = options.size ?? DEFAULT_SIZE;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const context = options.contextFactory?.(canvas) ?? canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is not available.");

  const thumbs = items.slice(0, MAX_ITEMS);
  if (thumbs.length === 0) {
    drawPlaceholder(context, size);
    return canvas.toDataURL("image/jpeg", 0.8);
  }

  const loader = options.imageLoader ?? loadImage;
  const loaded: (HTMLImageElement | null)[] = await Promise.all(
    thumbs.map(async (item) => {
      try {
        return await loader(item.thumbnail);
      } catch {
        return null;
      }
    }),
  );

  context.fillStyle = FALLBACK_COLOR;
  context.fillRect(0, 0, size, size);

  const gap = 2;
  const cell = Math.floor((size - gap * (GRID - 1)) / GRID);
  loaded.forEach((image, index) => {
    const row = Math.floor(index / GRID);
    const column = index % GRID;
    const x = column * (cell + gap);
    const y = row * (cell + gap);
    if (image) {
      drawCoverFit(context, image, x, y, cell);
    } else {
      context.fillStyle = "#282828";
      context.fillRect(x, y, cell, cell);
    }
  });

  return canvas.toDataURL("image/jpeg", 0.8);
}

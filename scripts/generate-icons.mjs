import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require("sharp");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "icons");
await mkdir(outDir, { recursive: true });

const svg = (name) => readFile(join(root, "public", "icons", name), "utf8");
const render = async (name, size, file) =>
  sharp(new TextEncoder().encode(await svg(name)), { density: 300 })
    .resize(size, size)
    .png()
    .toFile(join(outDir, file));

await Promise.all([
  render("icon.svg", 192, "icon-192.png"),
  render("icon.svg", 512, "icon-512.png"),
  render("icon.svg", 180, "apple-touch-icon-180x180.png"),
  render("icon-maskable.svg", 192, "icon-maskable-192.png"),
  render("icon-maskable.svg", 512, "icon-maskable-512.png"),
]);

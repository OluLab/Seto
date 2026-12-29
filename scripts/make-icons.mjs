// Exports every icon size from the one source SVG. Run with: npm run icons
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const svg = await readFile("src/brand/app-icon.svg");
const png = (size) =>
  sharp(svg, { density: 300 }).resize(size, size).removeAlpha().png().toBuffer();

await writeFile("src/app/apple-icon.png", await png(180));
await writeFile("src/app/icon.png", await png(96));
await writeFile("public/icons/icon-192.png", await png(192));
await writeFile("public/icons/icon-512.png", await png(512));

// favicon.ico is just a small header followed by ordinary PNGs.
const sizes = [16, 32, 48];
const images = await Promise.all(
  sizes.map((s) => sharp(svg, { density: 300 }).resize(s, s).ensureAlpha().png().toBuffer()),
);
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(size, at);
  header.writeUInt8(size, at + 1);
  header.writeUInt16LE(1, at + 4); // colour planes
  header.writeUInt16LE(32, at + 6); // bits per pixel
  header.writeUInt32LE(images[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
await writeFile("src/app/favicon.ico", Buffer.concat([header, ...images]));

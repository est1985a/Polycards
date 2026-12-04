// Makes the installable-website icons (public/manifest.webmanifest) from public/favicon.svg:
//   public/icon-192.png, public/icon-512.png  (purpose "any": the logo on the dark rounded square)
//   public/icon-maskable-512.png              (purpose "maskable": a full-bleed #15122b square with the
//                                              logo inside the central safe-zone circle, 80 % wide,
//                                              because Android crops these icons to a circle or squircle)
// The PNGs are committed. Run again only when the logo changes: node scripts/make-icons.mjs
// Every chunk but the image data (e.g. sharp's pHYs pixel density; text, time or EXIF chunks if any)
// is removed, then checked again (Andre doesn't want hidden metadata in repo files).
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';

const PUBLIC = new URL('../public/', import.meta.url);
const BG = '#15122b'; // Midnight bg, the same as the favicon's square and the manifest's colors
const favicon = readFileSync(new URL('favicon.svg', PUBLIC), 'utf8');

// The logo = every polygon of the favicon (viewBox 0 0 100 100), without its rounded square.
const polygons = favicon.match(/<polygon[^>]*\/>/g);
if (!polygons?.length) throw new Error('no polygons found in favicon.svg');
const points = polygons.flatMap((p) => /points="([^"]+)"/.exec(p)[1].trim().split(/\s+/).map((xy) => xy.split(',').map(Number)));
const xs = points.map(([x]) => x);
const ys = points.map(([, y]) => y);
const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };

// Maskable: the logo's corners must stay inside the safe-zone circle (diameter 80 % of the icon).
const SIZE = 512;
const safeDiameter = SIZE * 0.8;
const scale = (safeDiameter * 0.96) / Math.hypot(box.w, box.h);
const dx = SIZE / 2 - (box.x + box.w / 2) * scale;
const dy = SIZE / 2 - (box.y + box.h / 2) * scale;
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">`
  + `<rect width="${SIZE}" height="${SIZE}" fill="${BG}"/>`
  + `<g transform="translate(${dx.toFixed(2)} ${dy.toFixed(2)}) scale(${scale.toFixed(4)})">${polygons.join('')}</g></svg>`;

async function png(svg, size, file) {
  const buffer = await sharp(Buffer.from(svg), { density: 72 * (size / 100) * 4 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer()
    .then(stripChunks);
  checkChunks(buffer, file);
  writeFileSync(new URL(file, PUBLIC), buffer);
  console.log(`${file}: ${size}×${size}, ${buffer.length} bytes`);
}

// Only image chunks are allowed (no tEXt / iTXt / zTXt / tIME / eXIf / pHYs …).
const ALLOWED = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);

// Each chunk = length (4) + type (4) + data + CRC (4); the CRC covers only its own chunk, so dropping
// whole chunks keeps the file valid.
function stripChunks(buffer) {
  const parts = [buffer.subarray(0, 8)];
  let at = 8;
  while (at < buffer.length) {
    const end = at + 12 + buffer.readUInt32BE(at);
    if (ALLOWED.has(buffer.toString('latin1', at + 4, at + 8))) parts.push(buffer.subarray(at, end));
    at = end;
  }
  return Buffer.concat(parts);
}

function checkChunks(buffer, file) {
  let at = 8; // after the PNG signature
  const found = [];
  while (at < buffer.length) {
    const length = buffer.readUInt32BE(at);
    found.push(buffer.toString('latin1', at + 4, at + 8));
    at += 12 + length;
  }
  const extra = found.filter((type) => !ALLOWED.has(type));
  if (extra.length) throw new Error(`${file} has metadata chunks: ${extra.join(', ')}`);
}

await png(favicon, 192, 'icon-192.png');
await png(favicon, 512, 'icon-512.png');
await png(maskable, 512, 'icon-maskable-512.png');

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ICONS_DIR = path.resolve('src-tauri', 'icons');
fs.mkdirSync(ICONS_DIR, { recursive: true });

// Precompute CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgbaPixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgbaPixels.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, width, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= width) return;
  const idx = (y * width + x) * 4;
  if (idx + 3 >= buf.length) return;
  const alpha = Math.max(0, Math.min(1, a));
  const inv = 1 - alpha;
  buf[idx] = Math.round(buf[idx] * inv + r * alpha);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * alpha);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * alpha);
  buf[idx + 3] = Math.min(255, Math.round(buf[idx + 3] + 255 * alpha * (1 - buf[idx + 3] / 255)));
}

function renderOmniIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const radius = size * 0.2;

  // Rounded dark obsidian chassis + mint HUD geometric glyph
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.max(0, Math.abs(x - cx) - (size / 2 - radius - 1));
      const dy = Math.max(0, Math.abs(y - cy) - (size / 2 - radius - 1));
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + 0.5) {
        const edgeAlpha = dist > radius - 0.5 ? Math.max(0, radius + 0.5 - dist) : 1;
        // Obsidian surface (#0b0f14)
        blendPixel(buf, size, x, y, 11, 15, 20, edgeAlpha);

        // Crisp 1px inner border (#1f2937)
        if (dist > radius - Math.max(1.2, size * 0.04) && dist <= radius) {
          blendPixel(buf, size, x, y, 31, 41, 55, edgeAlpha * 0.9);
        }
      }

      // Central geometric HUD ring & core (mint #34d399)
      const rDist = Math.hypot(x - cx, y - cy);
      const outerRingR = size * 0.28;
      const stroke = Math.max(1.4, size * 0.055);
      if (Math.abs(rDist - outerRingR) <= stroke / 2) {
        const ringAlpha = Math.max(0, 1 - Math.abs(rDist - outerRingR) / (stroke / 2));
        blendPixel(buf, size, x, y, 52, 211, 153, ringAlpha);
      }

      // 4 cardinal crosshair ticks
      const tickMin = size * 0.34;
      const tickMax = size * 0.41;
      const tickHalfW = Math.max(0.9, size * 0.025);
      const onVert = Math.abs(x - cx) <= tickHalfW && Math.abs(y - cy) >= tickMin && Math.abs(y - cy) <= tickMax;
      const onHoriz = Math.abs(y - cy) <= tickHalfW && Math.abs(x - cx) >= tickMin && Math.abs(x - cx) <= tickMax;
      if (onVert || onHoriz) {
        blendPixel(buf, size, x, y, 52, 211, 153, 0.95);
      }

      // Inner terminal diamond core
      const manhattan = Math.abs(x - cx) + Math.abs(y - cy);
      const coreR = size * 0.11;
      if (manhattan <= coreR) {
        blendPixel(buf, size, x, y, 52, 211, 153, 1);
      }
    }
  }

  return encodePng(size, size, buf);
}

function encodeIco(pngBuffersWithSizes) {
  const count = pngBuffersWithSizes.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (const { size, png } of pngBuffersWithSizes) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffersWithSizes.map((x) => x.png)]);
}

const p16 = renderOmniIcon(16);
const p32 = renderOmniIcon(32);
const p48 = renderOmniIcon(48);
const p128 = renderOmniIcon(128);
const p256 = renderOmniIcon(256);

fs.writeFileSync(path.join(ICONS_DIR, '32x32.png'), p32);
fs.writeFileSync(path.join(ICONS_DIR, '128x128.png'), p128);
fs.writeFileSync(path.join(ICONS_DIR, '128x128@2x.png'), p256);
fs.writeFileSync(path.join(ICONS_DIR, 'icon.png'), p256);
fs.writeFileSync(
  path.join(ICONS_DIR, 'icon.ico'),
  encodeIco([
    { size: 16, png: p16 },
    { size: 32, png: p32 },
    { size: 48, png: p48 },
    { size: 256, png: p256 },
  ])
);

console.log('Generated OMNI Desktop icons in', ICONS_DIR);

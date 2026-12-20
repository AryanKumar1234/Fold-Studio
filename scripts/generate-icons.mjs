import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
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
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function insideRoundedRect(x, y, cx, cy, hw, hh, r) {
  const dx = Math.max(Math.abs(x - cx) - hw + r, 0);
  const dy = Math.max(Math.abs(y - cy) - hh + r, 0);
  return dx * dx + dy * dy <= r * r;
}

function blendPixel(buf, idx, r, g, b, a) {
  const alpha = a / 255;
  const inv = 1 - alpha;
  buf[idx] = Math.round(buf[idx] * inv + r * alpha);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * alpha);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * alpha);
  buf[idx + 3] = 255;
}

// Render clean geometric "Fold" layered monogram icon on deep slate/cobalt background
function renderFoldIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = maskable ? 0.62 : 0.78;
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      // Smooth dark-slate to deep-cobalt vertical gradient
      const t = y / (size - 1);
      const bgR = Math.round(15 + t * 10);
      const bgG = Math.round(23 + t * 24);
      const bgB = Math.round(42 + t * 58);

      const inFrame = maskable || insideRoundedRect(x, y, cx, cy, size * 0.48, size * 0.48, size * 0.21);
      if (!inFrame) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
        continue;
      }

      rgba[idx] = bgR;
      rgba[idx + 1] = bgG;
      rgba[idx + 2] = bgB;
      rgba[idx + 3] = 255;

      // Normalized coordinate in [-1, 1] relative to scaled emblem
      const nx = (x - cx) / (size * 0.5 * scale);
      const ny = (y - cy) / (size * 0.5 * scale);

      // Clean geometric Fold "F" + folded layer accent
      // Top diagonal fold plane (cobalt bright)
      if (nx >= -0.62 && nx <= 0.62 && ny >= -0.64 && ny <= -0.26) {
        const bevel = ny - (-0.64 + (nx + 0.62) * 0.08);
        if (bevel >= 0 && bevel <= 0.28) {
          blendPixel(rgba, idx, 59, 130, 246, 255);
        }
      }

      // Middle fold plane (crisp white)
      if (nx >= -0.62 && nx <= 0.36 && ny >= -0.14 && ny <= 0.16) {
        const bevel = ny - (-0.14 + (nx + 0.62) * 0.06);
        if (bevel >= 0 && bevel <= 0.24) {
          blendPixel(rgba, idx, 248, 250, 252, 255);
        }
      }

      // Left spine bar unifying the fold
      if (nx >= -0.62 && nx <= -0.32 && ny >= -0.64 && ny <= 0.64) {
        blendPixel(rgba, idx, 255, 255, 255, 255);
      }

      // Lower-right accent node (subtle amber dot signifying live gradient step)
      const dx = nx - 0.34;
      const dy = ny - 0.42;
      if (dx * dx + dy * dy <= 0.15 * 0.15) {
        blendPixel(rgba, idx, 96, 165, 250, 255);
      }
    }
  }

  return encodePng(size, size, rgba);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderFoldIcon(192, false));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderFoldIcon(512, false));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), renderFoldIcon(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderFoldIcon(180, true));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#192f64"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>
  <path d="M32 30H94L94 45L32 41Z" fill="#3b82f6"/>
  <path d="M32 54H80L80 68L32 65Z" fill="#f8fafc"/>
  <rect x="32" y="30" width="16" height="68" rx="3" fill="#ffffff"/>
  <circle cx="80" cy="86" r="8" fill="#60a5fa"/>
</svg>
`;
fs.writeFileSync(path.join(outDir, 'icon.svg'), svg, 'utf8');
console.log('Generated PWA icons in public/');

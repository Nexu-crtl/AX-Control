import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BUILD_DIR = path.resolve(process.cwd(), 'build');

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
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
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, width, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= width || y >= width || a <= 0) return;
  const idx = (y * width + x) * 4;
  const srcA = a / 255;
  const dstA = buf[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;

  buf[idx] = Math.round((r * srcA + buf[idx] * dstA * (1 - srcA)) / outA);
  buf[idx + 1] = Math.round((g * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
  buf[idx + 2] = Math.round((b * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function drawRoundedRect(buf, size, x0, y0, w, h, radius, colorFn) {
  const x1 = x0 + w;
  const y1 = y0 + h;
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
      // Signed distance to rounded rectangle
      const cx = Math.max(x0 + radius, Math.min(x + 0.5, x1 - radius));
      const cy = Math.max(y0 + radius, Math.min(y + 0.5, y1 - radius));
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + 0.7) {
        const aa = Math.max(0, Math.min(1, radius + 0.5 - dist));
        const [r, g, b, a] = colorFn(x / size, y / size);
        blendPixel(buf, size, x, y, r, g, b, Math.round(a * aa));
      }
    }
  }
}

function renderIconRgba(size) {
  const buf = Buffer.alloc(size * size * 4, 0);
  const s = (v) => v * size;

  // Outer dark chassis rounded square
  drawRoundedRect(buf, size, s(0.05), s(0.05), s(0.9), s(0.9), s(0.18), (nx, ny) => {
    const grad = 1 - ny * 0.25;
    return [
      Math.round(18 * grad + 4),
      Math.round(22 * grad + 5),
      Math.round(30 * grad + 8),
      255,
    ];
  });

  // Subtle metallic rim inset
  drawRoundedRect(buf, size, s(0.08), s(0.08), s(0.84), s(0.84), s(0.15), () => [
    38, 46, 60, 255,
  ]);
  drawRoundedRect(buf, size, s(0.095), s(0.095), s(0.81), s(0.81), s(0.135), (_nx, ny) => [
    Math.round(14 - ny * 3),
    Math.round(18 - ny * 3),
    Math.round(24 - ny * 3),
    255,
  ]);

  // 3 console fader channels representing channels + dual master
  const faders = [
    { cx: 0.28, capY: 0.56, accent: [56, 189, 248] },
    { cx: 0.50, capY: 0.36, accent: [56, 189, 248] },
    { cx: 0.72, capY: 0.44, accent: [34, 197, 94] },
  ];

  for (const f of faders) {
    // Groove
    drawRoundedRect(buf, size, s(f.cx - 0.032), s(0.20), s(0.064), s(0.60), s(0.025), () => [
      7, 9, 13, 255,
    ]);

    // Active illuminated track below cap
    const fillTop = f.capY + 0.04;
    const fillH = Math.max(0.02, 0.80 - fillTop);
    drawRoundedRect(
      buf,
      size,
      s(f.cx - 0.018),
      s(fillTop),
      s(0.036),
      s(fillH),
      s(0.014),
      () => [f.accent[0], f.accent[1], f.accent[2], 215]
    );

    // Fader cap body
    drawRoundedRect(
      buf,
      size,
      s(f.cx - 0.088),
      s(f.capY - 0.055),
      s(0.176),
      s(0.11),
      s(0.022),
      (_nx, ny) => {
        const shade = ny < f.capY ? 62 : 42;
        return [shade, shade + 8, shade + 20, 255];
      }
    );

    // Center high-contrast indicator line on cap
    drawRoundedRect(
      buf,
      size,
      s(f.cx - 0.082),
      s(f.capY - 0.01),
      s(0.164),
      s(0.02),
      s(0.005),
      () => [241, 245, 249, 255]
    );
  }

  return buf;
}

function buildIcoFromPngs(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = 1 (ICO)
  header.writeUInt16LE(count, 4);

  const dirSize = count * 16;
  let offset = 6 + dirSize;
  const dirBuffers = [];
  const dataBuffers = [];

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4); // color planes
    dir.writeUInt16LE(32, 6); // bpp
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    offset += png.length;
    dirBuffers.push(dir);
    dataBuffers.push(png);
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

fs.mkdirSync(BUILD_DIR, { recursive: true });

const sizes = [16, 32, 48, 64, 128, 256];
const pngEntries = sizes.map((size) => {
  const rgba = renderIconRgba(size);
  return { size, png: encodePng(size, size, rgba) };
});

const png256 = pngEntries.find((e) => e.size === 256).png;
const icoBuffer = buildIcoFromPngs(pngEntries);

fs.writeFileSync(path.join(BUILD_DIR, 'icon.png'), png256);
fs.writeFileSync(path.join(BUILD_DIR, 'icon.ico'), icoBuffer);

console.log('Generated build/icon.png (256x256) and build/icon.ico (multi-size)');

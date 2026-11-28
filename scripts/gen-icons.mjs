// Генерация PNG-иконок приложения без внешних зависимостей.
// Запуск: npm run icons
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '..', 'public', 'icons');

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundRectSdf(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
  );
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

// Возвращает цвет пикселя в нормализованных координатах [-1, 1].
function sample(x, y, scale) {
  const bgTop = [27, 35, 48];
  const bgBottom = [14, 16, 20];
  const t = Math.min(1, Math.max(0, (y + 1) / 2));
  let color = [
    mix(bgTop[0], bgBottom[0], t),
    mix(bgTop[1], bgBottom[1], t),
    mix(bgTop[2], bgBottom[2], t),
  ];

  const accent = [52, 211, 153];
  const bar = [230, 251, 242];

  // Гантель: гриф
  if (Math.abs(y) < 0.055 && Math.abs(x) < 0.62 * scale) color = bar;
  // Внутренние блины
  if (roundRectSdf(x, y, -0.5 * scale, 0, 0.085 * scale, 0.28 * scale, 0.05 * scale) < 0)
    color = accent;
  if (roundRectSdf(x, y, 0.5 * scale, 0, 0.085 * scale, 0.28 * scale, 0.05 * scale) < 0)
    color = accent;
  // Внешние блины
  if (roundRectSdf(x, y, -0.67 * scale, 0, 0.05 * scale, 0.19 * scale, 0.03 * scale) < 0)
    color = accent;
  if (roundRectSdf(x, y, 0.67 * scale, 0, 0.05 * scale, 0.19 * scale, 0.03 * scale) < 0)
    color = accent;

  return color;
}

function render(size, contentScale) {
  const ss = 4; // суперсэмплинг
  const big = size * ss;
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const nx = ((px * ss + sx + 0.5) / big) * 2 - 1;
          const ny = ((py * ss + sy + 0.5) / big) * 2 - 1;
          const c = sample(nx, ny, contentScale);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const n = ss * ss;
      const idx = (py * size + px) * 4;
      rgba[idx] = Math.round(r / n);
      rgba[idx + 1] = Math.round(g / n);
      rgba[idx + 2] = Math.round(b / n);
      rgba[idx + 3] = 255;
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync(outDir, { recursive: true });
const targets = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['maskable-192.png', 192, 0.62],
  ['maskable-512.png', 512, 0.62],
  ['apple-touch-icon.png', 180, 0.85],
];

for (const [name, size, scale] of targets) {
  writeFileSync(join(outDir, name), render(size, scale));
  console.log('generated', name, size + 'x' + size);
}

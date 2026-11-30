/**
 * Genera los íconos PNG de la PWA sin dependencias (Node puro + zlib).
 * Diseño: fondo negro, tarjeta clara con los 3 patrones de posición de un QR
 * y un bloque de acento.
 *
 *  - "any":      la tarjeta ocupa más espacio.
 *  - "maskable": todo el contenido dentro de la zona segura (círculo del 80 %),
 *                para que Android pueda recortarlo en círculo/squircle sin perder nada.
 *
 * Uso: node scripts/generate-icons.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'icons');

const BG = [0x11, 0x11, 0x11];
const CARD = [0xf4, 0xf1, 0xea];
const INK = [0x11, 0x11, 0x11];
const ACCENT = [0xff, 0x5a, 0x36];

// ── Codificador PNG mínimo (RGBA, 8 bits) ────────────────────────────────────
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filtro "None"
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ── Escena en coordenadas normalizadas (0..1) ────────────────────────────────
function inRoundRect(x, y, x0, y0, w, h, r) {
  if (x < x0 || y < y0 || x > x0 + w || y > y0 + h) return false;
  const cx = Math.min(Math.max(x, x0 + r), x0 + w - r);
  const cy = Math.min(Math.max(y, y0 + r), y0 + h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/** Devuelve el color del punto (x, y) para una tarjeta de lado `card`. */
function scene(card) {
  const c0 = (1 - card) / 2;
  const radius = card * 0.16;
  const pad = card * 0.16;
  const grid = card - pad * 2; // área tipo QR
  const m = grid / 17; // 17 módulos: 7 + 3 + 7

  const finder = (x, y, gx, gy) => {
    // patrón de posición 7×7: anillo negro, anillo claro, centro 3×3
    const lx = (x - gx) / m;
    const ly = (y - gy) / m;
    if (lx < 0 || ly < 0 || lx >= 7 || ly >= 7) return null;
    if (lx < 1 || ly < 1 || lx >= 6 || ly >= 6) return INK;
    if (lx >= 2 && ly >= 2 && lx < 5 && ly < 5) return INK;
    return CARD;
  };

  return (x, y) => {
    if (!inRoundRect(x, y, c0, c0, card, card, radius)) return BG;
    const gx = c0 + pad;
    const gy = c0 + pad;
    return (
      finder(x, y, gx, gy) ??
      finder(x, y, gx + 10 * m, gy) ??
      finder(x, y, gx, gy + 10 * m) ??
      (inRoundRect(x, y, gx + 10 * m, gy + 10 * m, 7 * m, 7 * m, m * 1.2) ? ACCENT : CARD)
    );
  };
}

/** Rasteriza con supermuestreo 4×4 para bordes suaves. */
function render(size, card) {
  const color = scene(card);
  const ss = 4;
  const buf = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const [cr, cg, cb] = color((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size);
          r += cr;
          g += cg;
          b += cb;
        }
      }
      const i = (py * size + px) * 4;
      const n = ss * ss;
      buf[i] = Math.round(r / n);
      buf[i + 1] = Math.round(g / n);
      buf[i + 2] = Math.round(b / n);
      buf[i + 3] = 255;
    }
  }
  return encodePng(size, buf);
}

mkdirSync(OUT, { recursive: true });
const icons = [
  ['icon-192.png', 192, 0.72],
  ['icon-512.png', 512, 0.72],
  // Maskable: tarjeta de 0.54 → sus esquinas quedan a 0.38 del centro (< 0.40 de la zona segura).
  ['icon-maskable-192.png', 192, 0.54],
  ['icon-maskable-512.png', 512, 0.54],
  ['apple-touch-icon.png', 180, 0.62],
];
for (const [name, size, card] of icons) {
  writeFileSync(join(OUT, name), render(size, card));
  console.log('✓', join('public/icons', name));
}
// Favicon para app.json (Expo genera el favicon.ico a partir de este PNG).
writeFileSync(join(ROOT, 'assets', 'favicon.png'), render(48, 0.8));
console.log('✓ assets/favicon.png');

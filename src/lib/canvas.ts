/**
 * Renderizado con HTML5 Canvas: el código QR y la tarjeta completa.
 * La misma función dibuja la vista previa en pantalla y la imagen PNG
 * que se comparte o descarga.
 */
import { Card } from './types';
import { QrMatrix } from './qr';
import { normalizeUrl, socialLinks } from './links';

export const CARD_W = 1080;
export const CARD_H = 1920; // 9:16, ideal para compartir en chats e historias

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const INK = '#111111';
const MUTED = '#6B6B6B';
const PAPER = '#FBFAF7';

/** Zona de silencio estándar: 4 módulos en blanco alrededor del QR. */
const QUIET_ZONE = 4;

/**
 * Dibuja el QR módulo a módulo. Agrupa módulos oscuros contiguos de cada fila
 * en un solo rectángulo y redondea los bordes a píxeles enteros para evitar
 * líneas finas (anti-aliasing) entre módulos, que dificultan el escaneo.
 */
export function drawQr(
  ctx: CanvasRenderingContext2D,
  qr: QrMatrix,
  x: number,
  y: number,
  size: number,
  color = INK,
  background = '#FFFFFF',
) {
  const total = qr.size + QUIET_ZONE * 2;
  const cell = size / total;
  const edge = (i: number) => Math.round(i * cell);

  ctx.fillStyle = background;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = color;

  for (let r = 0; r < qr.size; r++) {
    let c = 0;
    while (c < qr.size) {
      if (!qr.isDark(r, c)) {
        c++;
        continue;
      }
      const start = c;
      while (c < qr.size && qr.isDark(r, c)) c++;
      const x0 = x + edge(start + QUIET_ZONE);
      const x1 = x + edge(c + QUIET_ZONE);
      const y0 = y + edge(r + QUIET_ZONE);
      const y1 = y + edge(r + 1 + QUIET_ZONE);
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Recorta el texto con "…" para que quepa en maxWidth. */
function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return text.slice(0, lo).trimEnd() + '…';
}

/** Ajuste de línea por palabras con límite de líneas. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (let i = 0; i < words.length; i++) {
    const test = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(test).width <= maxWidth || !current) {
      current = test;
      continue;
    }
    lines.push(current);
    current = words[i];
    if (lines.length === maxLines - 1) {
      current = words.slice(i).join(' ');
      break;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines).map((l) => ellipsize(ctx, l, maxWidth));
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return (first + last).toUpperCase();
}

/** Dibuja la tarjeta completa (1080×1920) en el canvas recibido. `caption` va debajo del QR. */
export function renderCard(canvas: HTMLCanvasElement, card: Card, qr: QrMatrix | null, caption: string) {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const pad = 96;
  const inner = CARD_W - pad * 2;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // Fondo y franja de acento
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, CARD_W, 20);

  // Avatar con iniciales
  let y = pad + 40;
  const avatar = 136;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(pad + avatar / 2, y + avatar / 2, avatar / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 56px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials(card.fullName), pad + avatar / 2, y + avatar / 2 + 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  y += avatar + 110;

  // Nombre (hasta 2 líneas)
  const name = card.fullName.trim() || 'Tu nombre';
  ctx.fillStyle = card.fullName.trim() ? INK : '#B5B5B5';
  ctx.font = `800 84px ${FONT}`;
  for (const line of wrap(ctx, name, inner, 2)) {
    ctx.fillText(line, pad, y);
    y += 96;
  }

  // Puesto y empresa
  y += 4;
  if (card.jobTitle.trim()) {
    ctx.fillStyle = MUTED;
    ctx.font = `400 42px ${FONT}`;
    ctx.fillText(ellipsize(ctx, card.jobTitle.trim(), inner), pad, y);
    y += 58;
  }
  if (card.company.trim()) {
    ctx.fillStyle = INK;
    ctx.font = `700 42px ${FONT}`;
    ctx.fillText(ellipsize(ctx, card.company.trim(), inner), pad, y);
    y += 58;
  }

  // Separador
  y += 30;
  ctx.fillStyle = '#E4E1DA';
  ctx.fillRect(pad, y, inner, 3);
  y += 80;

  // Filas de contacto
  const rows: [string, string][] = [];
  if (card.phone.trim()) rows.push(['TEL', card.phone.trim()]);
  if (card.email.trim()) rows.push(['EMAIL', card.email.trim()]);
  if (card.website.trim()) rows.push(['WEB', normalizeUrl(card.website).replace(/^https?:\/\//, '')]);
  for (const s of socialLinks(card)) {
    rows.push([s.label.toUpperCase(), s.url.replace(/^https?:\/\/(www\.)?/, '')]);
  }
  const labelW = 210;
  for (const [label, value] of rows.slice(0, 6)) {
    ctx.fillStyle = MUTED;
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText(label, pad, y);
    ctx.fillStyle = INK;
    ctx.font = `500 36px ${FONT}`;
    ctx.fillText(ellipsize(ctx, value, inner - labelW), pad + labelW, y);
    y += 64;
  }

  // Panel del QR anclado abajo
  const qrSize = 620;
  const captionHeight = 72;
  const qrX = (CARD_W - qrSize) / 2;
  const qrY = CARD_H - pad - captionHeight - qrSize;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.08)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 40);
  ctx.fill();
  ctx.restore();

  if (qr) {
    drawQr(ctx, qr, qrX, qrY, qrSize);
  } else {
    ctx.fillStyle = '#B5B5B5';
    ctx.font = `500 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Completa tus datos', CARD_W / 2, qrY + qrSize / 2 - 10);
    ctx.fillText('para generar el QR', CARD_W / 2, qrY + qrSize / 2 + 40);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = MUTED;
  ctx.font = `500 32px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(caption, CARD_W / 2, CARD_H - pad - 8);
  ctx.textAlign = 'left';
}

/** Genera el PNG de la tarjeta en un canvas fuera de pantalla. */
export function cardToPngBlob(card: Card, qr: QrMatrix | null, caption: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  renderCard(canvas, card, qr, caption);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo generar la imagen.'))), 'image/png');
  });
}

/**
 * Qué se codifica en el QR. Depende de la conexión de quien lo muestra:
 *
 *  - CON conexión → URL de esta misma app con los datos en el fragmento (#...).
 *    Quien escanea abre la tarjeta en la web. No hay backend: los datos viajan
 *    dentro de la URL, y el fragmento nunca se envía al servidor de hosting.
 *
 *  - SIN conexión → los datos como texto plano, para que quien escanea los
 *    copie sin necesitar internet. El texto no lleva "https://": si incluyera
 *    https://instagram.com/..., la cámara podría ofrecer abrir esa red en lugar
 *    de mostrar el texto.
 */
import { normalizeUrl, socialLinks } from './links';
import { Card, CardField, EMPTY_CARD, hasContent } from './types';

/** Claves cortas en la URL para que el QR sea lo menos denso posible. */
const URL_KEYS: Record<string, CardField> = {
  n: 'fullName',
  j: 'jobTitle',
  o: 'company',
  t: 'phone',
  m: 'email',
  w: 'website',
  li: 'linkedin',
  ig: 'instagram',
  gh: 'github',
};
const FORMAT_VERSION = '1';
const MAX_FIELD_LENGTH = 200;

/** Quita "https://" y "www." para que el texto no se interprete como enlace. */
function bareUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
}

/** Datos como texto plano, una línea por dato (para el QR sin conexión). */
export function cardText(card: Card): string {
  const lines: string[] = [];
  if (card.fullName.trim()) lines.push(card.fullName.trim());
  const role = [card.jobTitle, card.company].map((s) => s.trim()).filter(Boolean).join(' · ');
  if (role) lines.push(role);
  if (card.phone.trim()) lines.push(`Tel: ${card.phone.trim()}`);
  if (card.email.trim()) lines.push(`Email: ${card.email.trim()}`);
  if (card.website.trim()) lines.push(`Web: ${bareUrl(normalizeUrl(card.website))}`);
  for (const s of socialLinks(card)) lines.push(`${s.label}: ${bareUrl(s.url)}`);
  return lines.join('\n');
}

/** URL base de la app desplegada (sin query ni fragmento), p. ej. https://mi-app.vercel.app/ */
export function appBaseUrl(): string {
  return new URL('./', window.location.href).href;
}

/** URL pública de la tarjeta: https://<app>/#v=1&n=...&t=... */
export function cardUrl(card: Card, base = appBaseUrl()): string {
  const params = new URLSearchParams();
  params.set('v', FORMAT_VERSION);
  for (const [key, field] of Object.entries(URL_KEYS)) {
    const value = card[field].trim();
    if (value) params.set(key, value);
  }
  return `${base}#${params.toString()}`;
}

/** Lee una tarjeta compartida desde el fragmento de la URL. null si no hay una válida. */
export function parseCardHash(hash: string): Card | null {
  const raw = hash.replace(/^#/, '');
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  if (params.get('v') !== FORMAT_VERSION) return null;
  const card: Card = { ...EMPTY_CARD };
  for (const [key, field] of Object.entries(URL_KEYS)) {
    card[field] = (params.get(key) ?? '').slice(0, MAX_FIELD_LENGTH);
  }
  return hasContent(card) ? card : null;
}

/** Con conexión, el enlace a la tarjeta; sin conexión, los datos como texto. Vacío si no hay datos. */
export function qrPayload(card: Card, online: boolean): string {
  if (!hasContent(card)) return '';
  return online ? cardUrl(card) : cardText(card);
}

export function qrCaption(online: boolean): string {
  return online ? 'Escanea para ver mi tarjeta' : 'Escanea para copiar mis datos';
}

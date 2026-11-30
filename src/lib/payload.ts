/**
 * Qué se codifica en el QR.
 *
 * Siempre es la URL de esta misma app con los datos en el fragmento (#...).
 * Quien escanea abre la tarjeta en la web. No importa si quien muestra el
 * código tiene internet: la URL se arma en el dispositivo con los datos ya
 * guardados. Quien escanea sí necesita conexión para abrir la página.
 *
 * No hay backend: los datos viajan dentro de la URL, y el fragmento nunca se
 * envía al servidor de hosting. Un solo enlace, sin otras URLs sueltas: si el
 * texto del QR incluyera https://instagram.com/..., la cámara abriría esa red
 * en lugar de la tarjeta.
 */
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

/** Un solo enlace a la tarjeta. Vacío si todavía no hay datos que compartir. */
export function qrPayload(card: Card): string {
  if (!hasContent(card)) return '';
  return cardUrl(card);
}

export const QR_CAPTION = 'Escanea para ver mi tarjeta';

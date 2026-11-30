/**
 * vCard 3.0 (RFC 2426) para el archivo .vcf que se descarga o comparte,
 * y utilidades de URLs de redes sociales.
 */
import { Card } from './types';

/** Escapa caracteres especiales según RFC 2426 (\ , ; y saltos de línea). */
function esc(value: string): string {
  return value
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/** Agrega https:// si el usuario escribió solo el dominio. */
export function normalizeUrl(value: string): string {
  const v = value.trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

/** Acepta usuario (@juan) o URL completa y devuelve la URL del perfil. */
function socialUrl(value: string, base: string): string {
  const v = value.trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v) || v.includes('.')) return normalizeUrl(v);
  return `${base}${v.replace(/^@/, '')}`;
}

export function socialLinks(card: Card): { label: string; url: string }[] {
  return [
    { label: 'LinkedIn', url: socialUrl(card.linkedin, 'https://www.linkedin.com/in/') },
    { label: 'Instagram', url: socialUrl(card.instagram, 'https://www.instagram.com/') },
    { label: 'GitHub', url: socialUrl(card.github, 'https://github.com/') },
  ].filter((s) => s.url);
}

/** Divide "Nombre Apellido" para el campo N (Apellidos;Nombres). */
function splitName(fullName: string): { given: string; family: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { given: parts[0] ?? '', family: '' };
  if (parts.length === 2) return { given: parts[0], family: parts[1] };
  // En nombres hispanos suele haber dos apellidos al final.
  return { given: parts.slice(0, -2).join(' '), family: parts.slice(-2).join(' ') };
}

export function buildVCard(card: Card): string {
  const { given, family } = splitName(card.fullName);
  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  lines.push(`N:${esc(family)};${esc(given)};;;`);
  lines.push(`FN:${esc(card.fullName || 'Contacto')}`);
  if (card.company.trim()) lines.push(`ORG:${esc(card.company)}`);
  if (card.jobTitle.trim()) lines.push(`TITLE:${esc(card.jobTitle)}`);
  if (card.phone.trim()) lines.push(`TEL;TYPE=CELL:${card.phone.replace(/[^\d+]/g, '')}`);
  if (card.email.trim()) lines.push(`EMAIL;TYPE=INTERNET:${esc(card.email)}`);
  const web = normalizeUrl(card.website);
  if (web) lines.push(`URL:${esc(web)}`);
  for (const s of socialLinks(card)) {
    lines.push(`URL;TYPE=${s.label.toUpperCase()}:${esc(s.url)}`);
  }
  lines.push('END:VCARD');
  // RFC 2426 usa CRLF como separador de líneas.
  return lines.join('\r\n');
}

/** Enlace directo: sitio web o, si no hay, la primera red social. */
export function primaryLink(card: Card): string {
  return normalizeUrl(card.website) || socialLinks(card)[0]?.url || '';
}

/** Nombre de archivo seguro, p. ej. "juan-perez". */
export function fileSlug(card: Card): string {
  const slug = card.fullName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'mi-tarjeta';
}

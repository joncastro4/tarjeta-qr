/** Utilidades de enlaces: URLs del sitio y redes sociales, y nombre de archivo. */
import { Card } from './types';

/** Agrega https:// si el usuario escribió solo el dominio. */
export function normalizeUrl(value: string): string {
  const v = value.trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

/**
 * Acepta usuario (@juan, juan.perez) o URL (https://…, instagram.com/juan) y
 * devuelve la URL del perfil. Solo se trata como URL si lleva protocolo o "/":
 * un usuario con punto (@jose.pm) no es un dominio.
 */
function socialUrl(value: string, base: string): string {
  const v = value.trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v) || v.includes('/')) return normalizeUrl(v);
  return `${base}${v.replace(/^@/, '')}`;
}

export function socialLinks(card: Card): { label: string; url: string }[] {
  return [
    { label: 'LinkedIn', url: socialUrl(card.linkedin, 'https://www.linkedin.com/in/') },
    { label: 'Instagram', url: socialUrl(card.instagram, 'https://www.instagram.com/') },
    { label: 'GitHub', url: socialUrl(card.github, 'https://github.com/') },
  ].filter((s) => s.url);
}

/** Nombre de archivo seguro, p. ej. "juan-perez". */
export function fileSlug(card: Card): string {
  const slug = card.fullName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita acentos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'mi-tarjeta';
}

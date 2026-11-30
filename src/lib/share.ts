/**
 * Web Share API (navigator.share) con degradación progresiva:
 *   1. Compartir archivos (.vcf + .png) si el navegador lo permite.
 *   2. Compartir solo uno de los archivos.
 *   3. Compartir texto plano.
 *   4. Si no hay Web Share (p. ej. Firefox de escritorio) → descarga vía Blob URL.
 */
import { Card } from './types';
import { buildVCard, fileSlug, primaryLink } from './vcard';

export type ShareResult = 'shared' | 'cancelled' | 'unsupported';

export function vcardBlob(card: Card): Blob {
  return new Blob([buildVCard(card)], { type: 'text/vcard;charset=utf-8' });
}

/** Descarga un Blob creando un enlace temporal con un Blob URL. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function canShareFiles(files: File[]): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files });
}

function summary(card: Card): string {
  return [card.fullName, [card.jobTitle, card.company].filter(Boolean).join(' · '), card.phone, card.email, primaryLink(card)]
    .map((s) => s.trim())
    .filter(Boolean)
    .join('\n');
}

export async function shareCard(card: Card, png: Blob): Promise<ShareResult> {
  if (typeof navigator.share !== 'function') return 'unsupported';

  const slug = fileSlug(card);
  const vcf = new File([vcardBlob(card)], `${slug}.vcf`, { type: 'text/vcard' });
  const img = new File([png], `${slug}.png`, { type: 'image/png' });
  const title = card.fullName ? `Tarjeta de ${card.fullName}` : 'Mi tarjeta';

  const candidates: ShareData[] = [];
  for (const files of [[vcf, img], [vcf], [img]]) {
    if (canShareFiles(files)) {
      candidates.push({ files, title });
      break;
    }
  }
  candidates.push({ title, text: summary(card) });

  try {
    await navigator.share(candidates[0]);
    return 'shared';
  } catch (err) {
    // El usuario cerró la hoja de compartir: no es un error.
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    // Algunos navegadores rechazan ciertos tipos de archivo: reintentar con texto.
    if (candidates.length > 1) {
      try {
        await navigator.share(candidates[candidates.length - 1]);
        return 'shared';
      } catch (err2) {
        if (err2 instanceof DOMException && err2.name === 'AbortError') return 'cancelled';
      }
    }
    return 'unsupported';
  }
}

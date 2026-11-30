/**
 * Guardar la imagen de la tarjeta:
 *  - En teléfonos: Web Share API (navigator.share) con el PNG como archivo, que
 *    abre el menú nativo de compartir (Guardar imagen, WhatsApp, Drive…).
 *  - En computadora, o si el navegador no puede compartir archivos: descarga
 *    directa mediante un Blob URL.
 */

export type SaveResult = 'shared' | 'downloaded' | 'cancelled';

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

/** Pantalla táctil como entrada principal (teléfonos y tabletas, no laptops con touch). */
function isTouchDevice(): boolean {
  return navigator.maxTouchPoints > 0 && !!window.matchMedia?.('(pointer: coarse)').matches;
}

export async function saveImage(blob: Blob, filename: string): Promise<SaveResult> {
  const file = new File([blob], filename, { type: 'image/png' });
  const canShareFile = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

  if (isTouchDevice() && canShareFile) {
    try {
      // Solo el archivo: algunas apps de Android descartan la imagen si también llega texto.
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      // El usuario cerró el menú: no es un error y no hay que descargar nada.
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Cualquier otro fallo (p. ej. NotAllowedError): se descarga como respaldo.
    }
  }

  downloadBlob(blob, filename);
  return 'downloaded';
}

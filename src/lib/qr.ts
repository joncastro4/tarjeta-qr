/**
 * Codificación QR. La librería `qrcode-generator` (MIT, sin dependencias) solo
 * calcula la matriz de módulos; el dibujo lo hacemos nosotros en Canvas.
 * Se empaqueta dentro del bundle, así que funciona sin red (sin CDN).
 */
import qrcode from 'qrcode-generator';

export interface QrMatrix {
  /** Módulos por lado (21 para versión 1, +4 por versión). */
  size: number;
  /** Versión QR (1-40). Más alta = más denso = más difícil de escanear. */
  version: number;
  /** Bytes codificados (UTF-8). */
  bytes: number;
  isDark(row: number, col: number): boolean;
}

/**
 * qrcode-generator trunca cada carácter a 1 byte (c & 0xff), lo que rompe
 * acentos y ñ. Convertimos a UTF-8 y pasamos cada byte como un carácter.
 */
function toUtf8ByteString(text: string): { str: string; length: number } {
  const bytes = new TextEncoder().encode(text);
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return { str, length: bytes.length };
}

/** Devuelve null si no hay texto o si excede la capacidad máxima del QR. */
export function createQr(text: string, ecc: 'L' | 'M' | 'Q' | 'H' = 'M'): QrMatrix | null {
  if (!text) return null;
  try {
    const { str, length } = toUtf8ByteString(text);
    const qr = qrcode(0, ecc); // 0 = elegir automáticamente la versión mínima
    qr.addData(str, 'Byte');
    qr.make();
    const size = qr.getModuleCount();
    return {
      size,
      version: (size - 17) / 4,
      bytes: length,
      isDark: (r, c) => qr.isDark(r, c),
    };
  } catch {
    return null;
  }
}

/** Por encima de esta versión el QR empieza a costar en cámaras de gama baja. */
export const DENSE_QR_VERSION = 13;

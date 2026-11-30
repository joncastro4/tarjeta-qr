import { useEffect, useRef } from 'react';
import { drawQr } from '../lib/canvas';
import { QrMatrix } from '../lib/qr';

/**
 * QR solo, a tamaño grande, para el modo "Presentar".
 * Ajusta la resolución interna al devicePixelRatio para que se vea nítido.
 */
export function QrCanvas({ qr, size }: { qr: QrMatrix; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const px = Math.round(size * dpr);
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (ctx) drawQr(ctx, qr, 0, 0, px);
  }, [qr, size]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label="Código QR de contacto"
      style={{ width: size, height: size, display: 'block', borderRadius: 16 }}
    />
  );
}

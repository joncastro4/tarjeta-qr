import { useEffect, useRef } from 'react';
import { renderCard } from '../lib/canvas';
import { QrMatrix } from '../lib/qr';
import { Card } from '../lib/types';

/** Vista previa en vivo de la tarjeta, dibujada en un <canvas> HTML5. */
export function CardCanvas({ card, qr, caption }: { card: Card; qr: QrMatrix | null; caption: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (ref.current) renderCard(ref.current, card, qr, caption);
  }, [card, qr, caption]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`Tarjeta de presentación de ${card.fullName || 'contacto'} con código QR`}
      style={{
        display: 'block',
        width: '100%',
        height: 'auto',
        aspectRatio: '9 / 16',
        borderRadius: 24,
        boxShadow: '0 20px 50px rgba(17,17,17,0.12), 0 2px 6px rgba(17,17,17,0.06)',
        background: '#FBFAF7',
      }}
    />
  );
}

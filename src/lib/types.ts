/** Datos de la tarjeta de contacto que configura el usuario. */
export interface Card {
  fullName: string;
  jobTitle: string;
  company: string;
  phone: string;
  email: string;
  website: string;
  linkedin: string;
  instagram: string;
  github: string;
  /** Marca de tiempo de la última modificación (ms). */
  updatedAt: number;
}

export const EMPTY_CARD: Card = {
  fullName: '',
  jobTitle: '',
  company: '',
  phone: '',
  email: '',
  website: '',
  linkedin: '',
  instagram: '',
  github: '',
  updatedAt: 0,
};

/** Campos de texto que el usuario puede llenar. */
export type CardField = Exclude<keyof Card, 'updatedAt'>;

/** Copia solo los campos conocidos (descarta campos viejos o ajenos). */
export function sanitizeCard(data: Partial<Record<string, unknown>>): Card {
  const card: Card = { ...EMPTY_CARD };
  for (const key of Object.keys(EMPTY_CARD) as (keyof Card)[]) {
    const value = data[key];
    if (key === 'updatedAt') card.updatedAt = typeof value === 'number' ? value : 0;
    else if (typeof value === 'string') card[key] = value;
  }
  return card;
}

export function hasContent(card: Card): boolean {
  return [card.fullName, card.phone, card.email, card.website, card.linkedin, card.instagram, card.github].some(
    (v) => v.trim() !== '',
  );
}

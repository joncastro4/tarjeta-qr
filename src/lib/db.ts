/**
 * Persistencia local con IndexedDB.
 * La tarjeta nunca sale del dispositivo: no hay servidor ni API externa.
 */
import { Card, sanitizeCard } from './types';

const DB_NAME = 'tarjeta-qr-db';
const STORE = 'cards';
const CARD_KEY = 'me';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador no puede guardar la tarjeta.'));
      return;
    }
    // Sin versión: abre la versión actual (o crea la 1 si no existe).
    const request = indexedDB.open(DB_NAME);
    // Se ejecuta solo la primera vez: aquí se crea el esquema.
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      if (db.objectStoreNames.contains(STORE)) {
        resolve(db);
        return;
      }
      // La base existe pero sin el almacén (incompleta): se sube la versión para crearlo.
      const nextVersion = db.version + 1;
      db.close();
      const repair = indexedDB.open(DB_NAME, nextVersion);
      repair.onupgradeneeded = () => repair.result.createObjectStore(STORE);
      repair.onsuccess = () => resolve(repair.result);
      repair.onerror = () => reject(repair.error);
      // Otra pestaña tiene la base abierta: no esperar indefinidamente.
      repair.onblocked = () => reject(new Error('Cierra las otras pestañas de la tarjeta e inténtalo de nuevo.'));
    };
    request.onerror = () => reject(request.error);
  });
  // Si falla, permitimos reintentar en la siguiente llamada.
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadCard(): Promise<Card | null> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readonly');
  const stored = await promisify<Record<string, unknown> | undefined>(tx.objectStore(STORE).get(CARD_KEY));
  // Solo se conservan los campos actuales: tolera datos guardados por versiones anteriores.
  return stored ? sanitizeCard(stored) : null;
}

export async function saveCard(card: Card): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).put(card, CARD_KEY);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function clearCard(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  tx.objectStore(STORE).delete(CARD_KEY);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

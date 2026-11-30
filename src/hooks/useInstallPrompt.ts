import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Cómo se puede instalar la app en este dispositivo:
 *  - 'prompt'         → Chrome/Edge (Android y escritorio): botón "Instalar" propio
 *                       usando el evento `beforeinstallprompt`.
 *  - 'ios'            → iPhone/iPad: Apple no expone ese evento; se instala a mano
 *                       con Compartir → "Agregar a inicio".
 *  - 'android-manual' → Android sin `beforeinstallprompt` (Samsung Internet, Firefox…):
 *                       se instala desde el menú del navegador.
 *  - null             → ya instalada o sin opción conocida.
 */
export type InstallMode = 'prompt' | 'ios' | 'android-manual' | null;

const DISMISS_KEY = 'tarjeta-qr:install-hint-dismissed';
/** Tiempo de espera de `beforeinstallprompt` antes de mostrar instrucciones manuales. */
const PROMPT_GRACE_MS = 4000;

function isIOS(): boolean {
  const ua = navigator.userAgent;
  // iPadOS 13+ se identifica como Mac, pero con pantalla táctil.
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function useInstallPrompt() {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone);
  const [graceOver, setGraceOver] = useState(false);
  const [dismissed, setDismissed] = useState(wasDismissed);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    const t = setTimeout(() => setGraceOver(true), PROMPT_GRACE_MS);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      clearTimeout(t);
    };
  }, []);

  const install = useCallback(async () => {
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    setEvent(null);
  }, [event]);

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // modo privado sin almacenamiento: solo se oculta en esta sesión
    }
  }, []);

  let mode: InstallMode = null;
  if (!installed) {
    if (event) mode = 'prompt';
    else if (!dismissed && isIOS()) mode = 'ios';
    else if (!dismissed && graceOver && /android/i.test(navigator.userAgent)) mode = 'android-manual';
  }

  return { mode, install, dismiss };
}

import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  useWindowDimensions,
  View,
} from 'react-native';
import { CardCanvas } from './src/components/CardCanvas';
import { CardViewer } from './src/components/CardViewer';
import { InstallBanner } from './src/components/InstallBanner';
import { QrCanvas } from './src/components/QrCanvas';
import { useInstallPrompt } from './src/hooks/useInstallPrompt';
import { useOnlineStatus } from './src/hooks/useOnlineStatus';
import { cardToPngBlob } from './src/lib/canvas';
import { clearCard, loadCard, saveCard } from './src/lib/db';
import { appBaseUrl, parseCardHash, qrCaption, qrPayload } from './src/lib/payload';
import { createQr, DENSE_QR_VERSION } from './src/lib/qr';
import { downloadBlob, shareCard, vcardBlob } from './src/lib/share';
import { Card, EMPTY_CARD, hasContent } from './src/lib/types';
import { fileSlug } from './src/lib/vcard';

type Tab = 'card' | 'edit';
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const INK = '#111111';
const PAPER = '#F4F1EA';
const MUTED = '#6B6B6B';

/**
 * Si la URL trae una tarjeta en el fragmento (#v=1&n=...), es alguien que
 * escaneó un QR: se muestra la página pública. Si no, la app del dueño.
 */
export default function App() {
  const [sharedCard, setSharedCard] = useState<Card | null>(() => parseCardHash(window.location.hash));

  useEffect(() => {
    // hashchange: se abre otra tarjeta en la misma pestaña; popstate: botón "atrás".
    const sync = () => setSharedCard(parseCardHash(window.location.hash));
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  if (sharedCard) {
    return (
      <CardViewer
        card={sharedCard}
        onCreateOwn={() => {
          // Quita el fragmento sin recargar (funciona también sin conexión).
          window.history.pushState(null, '', appBaseUrl());
          setSharedCard(null);
        }}
      />
    );
  }
  return <OwnerApp />;
}

function OwnerApp() {
  const [card, setCard] = useState<Card>(EMPTY_CARD);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>('card');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [presenting, setPresenting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { mode: installMode, install, dismiss: dismissInstall } = useInstallPrompt();
  const online = useOnlineStatus();
  const pngRef = useRef<Blob | null>(null);
  const { width, height } = useWindowDimensions();

  // ── Carga inicial desde IndexedDB ────────────────────────────────────────
  useEffect(() => {
    loadCard()
      .then((stored) => {
        if (stored) setCard(stored);
        else setTab('edit'); // primera vez: directo al editor
        // Acceso directo del manifest: ?modo=presentar
        const params = new URLSearchParams(window.location.search);
        if (stored && hasContent(stored) && params.get('modo') === 'presentar') setPresenting(true);
      })
      .catch(() => {
        setTab('edit');
        showToast('No se pudo leer el almacenamiento local');
      })
      .finally(() => setLoaded(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Autoguardado (debounce) en IndexedDB ─────────────────────────────────
  useEffect(() => {
    if (!loaded || card.updatedAt === 0) return;
    setSaveState('saving');
    const t = setTimeout(() => {
      saveCard(card)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('error'));
    }, 350);
    return () => clearTimeout(t);
  }, [card, loaded]);

  // ── QR según la conexión: con red → URL de la tarjeta web; sin red → texto.
  //    Solo se recalcula cuando cambia el contenido codificado.
  const payload = qrPayload(card, online);
  const caption = qrCaption(online);
  const qr = useMemo(() => createQr(payload), [payload]);

  // ── PNG pregenerado: navigator.share debe llamarse dentro del gesto del
  //    usuario (Safari lo exige), así que no podemos esperar a generarlo al tocar.
  useEffect(() => {
    const t = setTimeout(() => {
      cardToPngBlob(card, qr, caption)
        .then((blob) => (pngRef.current = blob))
        .catch(() => (pngRef.current = null));
    }, 300);
    return () => clearTimeout(t);
  }, [card, qr, caption]);

  const update = useCallback(<K extends keyof Card>(key: K, value: Card[K]) => {
    setCard((c) => ({ ...c, [key]: value, updatedAt: Date.now() }));
  }, []);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast((m) => (m === message ? null : m)), 2600);
  }

  async function onShare() {
    const png = pngRef.current ?? (await cardToPngBlob(card, qr, caption));
    const result = await shareCard(card, png);
    if (result === 'shared') showToast('Tarjeta compartida');
    if (result === 'unsupported') {
      downloadBlob(vcardBlob(card), `${fileSlug(card)}.vcf`);
      showToast('Tu navegador no permite compartir: se descargó el .vcf');
    }
  }

  async function onDownloadPng() {
    const png = pngRef.current ?? (await cardToPngBlob(card, qr, caption));
    downloadBlob(png, `${fileSlug(card)}.png`);
  }

  async function onReset() {
    if (!window.confirm('¿Borrar todos los datos de la tarjeta de este dispositivo?')) return;
    await clearCard().catch(() => undefined);
    setCard(EMPTY_CARD);
    setSaveState('idle');
    showToast('Datos borrados');
  }

  const ready = hasContent(card) && !!qr;
  const qrTooLong = hasContent(card) && !!payload && !qr;
  const presentSize = Math.min(width - 48, height - 260, 560);

  if (!loaded) {
    return <View style={[styles.root, { justifyContent: 'center', alignItems: 'center' }]} />;
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          <InstallBanner mode={installMode} onInstall={install} onDismiss={dismissInstall} />

          {/* Pestañas */}
          <View style={styles.tabs} accessibilityRole="tablist">
            {(['card', 'edit'] as Tab[]).map((t) => (
              <Pressable
                key={t}
                onPress={() => setTab(t)}
                style={[styles.tab, tab === t && styles.tabActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === t }}
              >
                <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                  {t === 'card' ? 'Mi tarjeta' : 'Editar'}
                </Text>
              </Pressable>
            ))}
          </View>

          {tab === 'card' ? (
            <View>
              <CardCanvas card={card} qr={qr} caption={caption} />

              {/* Modo del QR: automático según la conexión */}
              <View style={styles.mode} accessibilityLiveRegion="polite">
                <View style={[styles.modeDot, { backgroundColor: online ? '#0F9D58' : '#9A9A9A' }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.modeTitle}>{online ? 'Con conexión' : 'Sin conexión'}</Text>
                  <Text style={styles.modeText}>
                    {online
                      ? 'El QR abre tu tarjeta en la web para quien lo escanee.'
                      : 'El QR contiene tus datos como texto para que los copien.'}
                  </Text>
                </View>
              </View>
              {qrTooLong && <Text style={styles.warn}>Hay demasiados datos para un QR. Acorta algunos campos.</Text>}
              {qr && qr.version > DENSE_QR_VERSION && (
                <Text style={styles.warn}>El QR es muy denso (versión {qr.version}). Menos campos = escaneo más fácil.</Text>
              )}
              {qr && (
                <Text style={styles.meta}>
                  QR versión {qr.version} · {qr.size}×{qr.size} módulos · {qr.bytes} bytes
                </Text>
              )}

              <Button label="Presentar QR" primary disabled={!ready} onPress={() => setPresenting(true)} />
              <View style={styles.row}>
                <Button label="Compartir" disabled={!ready} onPress={onShare} style={{ flex: 1 }} />
                <Button label="Imagen PNG" disabled={!ready} onPress={onDownloadPng} style={{ flex: 1 }} />
              </View>
              <Button
                label="Descargar contacto (.vcf)"
                disabled={!hasContent(card)}
                onPress={() => downloadBlob(vcardBlob(card), `${fileSlug(card)}.vcf`)}
              />
            </View>
          ) : (
            <View>
              {!hasContent(card) && (
                <View style={styles.welcome}>
                  <Text style={styles.welcomeTitle}>Crea tu tarjeta</Text>
                  <Text style={styles.welcomeText}>
                    Todo se guarda solo en este dispositivo. Una vez instalada, la app funciona sin internet.
                  </Text>
                </View>
              )}

              <Section title="Identidad">
                <Field label="Nombre completo" value={card.fullName} onChangeText={(v) => update('fullName', v)} autoComplete="name" autoCapitalize="words" />
                <Field label="Puesto" value={card.jobTitle} onChangeText={(v) => update('jobTitle', v)} placeholder="Ej. Ingeniera de software" />
                <Field label="Empresa" value={card.company} onChangeText={(v) => update('company', v)} />
              </Section>

              <Section title="Contacto">
                <Field label="Teléfono" value={card.phone} onChangeText={(v) => update('phone', v)} inputMode="tel" autoComplete="tel" placeholder="+52 55 1234 5678" />
                <Field label="Correo" value={card.email} onChangeText={(v) => update('email', v)} inputMode="email" autoComplete="email" autoCapitalize="none" />
                <Field label="Sitio web" value={card.website} onChangeText={(v) => update('website', v)} inputMode="url" autoCapitalize="none" placeholder="tusitio.com" />
              </Section>

              <Section title="Redes">
                <Field label="LinkedIn" value={card.linkedin} onChangeText={(v) => update('linkedin', v)} autoCapitalize="none" placeholder="usuario o URL" />
                <Field label="Instagram" value={card.instagram} onChangeText={(v) => update('instagram', v)} autoCapitalize="none" placeholder="@usuario" />
                <Field label="GitHub" value={card.github} onChangeText={(v) => update('github', v)} autoCapitalize="none" placeholder="usuario" />
              </Section>

              <Text style={styles.saveState}>
                {saveState === 'saving' && 'Guardando…'}
                {saveState === 'saved' && '✓ Guardado en este dispositivo (IndexedDB)'}
                {saveState === 'error' && 'No se pudo guardar'}
              </Text>

              <Button label="Ver mi tarjeta" primary disabled={!hasContent(card)} onPress={() => setTab('card')} />
              <Pressable onPress={onReset} style={styles.resetBtn} accessibilityRole="button">
                <Text style={styles.resetText}>Borrar datos</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modo presentar: QR a pantalla completa */}
      {presenting && qr && (
        <Pressable style={styles.present} onPress={() => setPresenting(false)} accessibilityLabel="Cerrar modo presentar">
          <Text style={styles.presentName}>{card.fullName}</Text>
          {!!card.jobTitle && <Text style={styles.presentRole}>{card.jobTitle}</Text>}
          <View style={styles.presentQr}>
            <QrCanvas qr={qr} size={presentSize} />
          </View>
          <Text style={styles.presentHint}>{caption}</Text>
          <Text style={styles.presentClose}>Toca para cerrar</Text>
        </Pressable>
      )}

      {toast && (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

// ── Componentes de UI ───────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} placeholderTextColor="#A8A8A8" aria-label={label} {...props} />
    </View>
  );
}

function Button({
  label,
  onPress,
  primary,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.btn,
        primary ? styles.btnPrimary : styles.btnSecondary,
        disabled && styles.btnDisabled,
        pressed && !disabled && { opacity: 0.85, transform: [{ scale: 0.99 }] },
        style,
      ]}
    >
      <Text style={[styles.btnText, primary && styles.btnTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

// ── Estilos ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER },
  scroll: { paddingVertical: 24, paddingHorizontal: 20 },
  container: { width: '100%', maxWidth: 440, alignSelf: 'center' },

  tabs: { flexDirection: 'row', backgroundColor: '#E8E4DA', borderRadius: 12, padding: 4, marginBottom: 20 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  tabText: { fontSize: 15, fontWeight: '600', color: MUTED },
  tabTextActive: { color: INK },

  meta: { fontSize: 12, color: MUTED, marginTop: 8 },
  warn: { fontSize: 13, color: '#B3401F', marginTop: 8 },

  row: { flexDirection: 'row', gap: 12 },
  btn: { borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 12 },
  btnPrimary: { backgroundColor: INK },
  btnSecondary: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDD8CC' },
  btnDisabled: { opacity: 0.4 },
  btnText: { fontSize: 16, fontWeight: '700', color: INK },
  btnTextPrimary: { color: '#FFFFFF' },

  mode: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginTop: 20,
  },
  modeDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5, marginRight: 10 },
  modeTitle: { fontSize: 14, fontWeight: '700', color: INK },
  modeText: { fontSize: 13, color: MUTED, marginTop: 2, lineHeight: 18 },

  welcome: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, marginBottom: 20 },
  welcomeTitle: { fontSize: 18, fontWeight: '800', color: INK },
  welcomeText: { fontSize: 14, color: MUTED, marginTop: 6, lineHeight: 20 },

  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: MUTED, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
  field: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: INK, marginBottom: 6 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDD8CC',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16, // ≥16px evita el zoom automático de iOS al enfocar
    color: INK,
  },

  saveState: { fontSize: 13, color: '#0F7A45', minHeight: 18 },
  resetBtn: { alignItems: 'center', paddingVertical: 16 },
  resetText: { color: '#B3401F', fontSize: 14, fontWeight: '600' },

  present: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  presentName: { fontSize: 26, fontWeight: '800', color: INK, textAlign: 'center' },
  presentRole: { fontSize: 16, color: MUTED, marginTop: 4, textAlign: 'center' },
  presentQr: { marginVertical: 24 },
  presentHint: { fontSize: 15, color: INK, textAlign: 'center' },
  presentClose: { fontSize: 13, color: MUTED, marginTop: 12 },

  toast: {
    position: 'absolute',
    bottom: 28,
    alignSelf: 'center',
    backgroundColor: INK,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
  },
  toastText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});

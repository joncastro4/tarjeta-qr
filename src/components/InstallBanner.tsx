import { Pressable, StyleSheet, Text, View } from 'react-native';
import { InstallMode } from '../hooks/useInstallPrompt';

/** Aviso de instalación adaptado a cada plataforma. */
export function InstallBanner({
  mode,
  onInstall,
  onDismiss,
}: {
  mode: InstallMode;
  onInstall: () => void;
  onDismiss: () => void;
}) {
  if (!mode) return null;

  if (mode === 'prompt') {
    return (
      <Pressable style={styles.banner} onPress={onInstall} accessibilityRole="button">
        <Text style={styles.text}>Agrega la tarjeta a tu pantalla de inicio</Text>
        <Text style={styles.action}>Instalar</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.banner}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Instala la app en tu teléfono</Text>
        {mode === 'ios' ? (
          <Text style={styles.text}>
            Toca <Text style={styles.strong}>Compartir</Text> (el cuadro con la flecha ↑) y elige{' '}
            <Text style={styles.strong}>"Agregar a inicio"</Text>.
          </Text>
        ) : (
          <Text style={styles.text}>
            Abre el menú <Text style={styles.strong}>⋮</Text> del navegador y elige{' '}
            <Text style={styles.strong}>"Instalar app"</Text> o{' '}
            <Text style={styles.strong}>"Agregar a la pantalla principal"</Text>.
          </Text>
        )}
      </View>
      <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Cerrar aviso" style={styles.close}>
        <Text style={styles.closeText}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#111111',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  title: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginBottom: 2 },
  text: { color: '#D9D9D9', fontSize: 13, lineHeight: 18, flexShrink: 1, marginRight: 12 },
  strong: { color: '#FFFFFF', fontWeight: '700' },
  action: { color: '#FFFFFF', fontWeight: '800', fontSize: 14, textDecorationLine: 'underline' },
  close: { paddingLeft: 12, paddingVertical: 4 },
  closeText: { color: '#BDBDBD', fontSize: 16 },
});

/**
 * Página pública de una tarjeta: la abre quien escanea el QR (con conexión).
 * Los datos llegan en el fragmento de la URL (#v=1&n=...), así que es de solo
 * lectura y no toca el IndexedDB de quien la visita.
 */
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { initials } from '../lib/canvas';
import { Card } from '../lib/types';
import { normalizeUrl, socialLinks } from '../lib/vcard';

const INK = '#111111';
const MUTED = '#6B6B6B';
const PAPER = '#F4F1EA';

interface Row {
  label: string;
  value: string;
  href: string;
}

/** Solo URLs http(s) bien formadas (los datos vienen de una URL que cualquiera puede editar). */
function isValidWebUrl(href: string): boolean {
  try {
    const u = new URL(href);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.');
  } catch {
    return false;
  }
}

function rowsFor(card: Card): Row[] {
  const rows: Row[] = [];
  const phone = card.phone.trim();
  if (phone) rows.push({ label: 'Teléfono', value: phone, href: `tel:${phone.replace(/[^\d+]/g, '')}` });
  const email = card.email.trim();
  if (email) rows.push({ label: 'Correo', value: email, href: `mailto:${encodeURIComponent(email)}` });
  const web = normalizeUrl(card.website);
  if (web && isValidWebUrl(web)) rows.push({ label: 'Sitio web', value: web.replace(/^https?:\/\//, ''), href: web });
  for (const s of socialLinks(card)) {
    if (!isValidWebUrl(s.url)) continue;
    rows.push({ label: s.label, value: s.url.replace(/^https?:\/\/(www\.)?/, ''), href: s.url });
  }
  return rows;
}

function open(href: string) {
  // tel: y mailto: abren la app del teléfono; las URLs web, una pestaña nueva.
  if (/^https?:\/\//i.test(href)) window.open(href, '_blank', 'noopener,noreferrer');
  else if (/^(tel|mailto):/i.test(href)) window.location.href = href;
}

export function CardViewer({ card, onCreateOwn }: { card: Card; onCreateOwn: () => void }) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${card.fullName || 'Contacto'} · Tarjeta digital`;
    return () => {
      document.title = previous;
    };
  }, [card.fullName]);

  const role = [card.jobTitle.trim(), card.company.trim()].filter(Boolean);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.band} />
          <View style={styles.body}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(card.fullName)}</Text>
            </View>
            <Text style={styles.name} accessibilityRole="header">
              {card.fullName || 'Contacto'}
            </Text>
            {!!card.jobTitle.trim() && <Text style={styles.jobTitle}>{card.jobTitle.trim()}</Text>}
            {!!card.company.trim() && <Text style={styles.company}>{card.company.trim()}</Text>}
            {role.length === 0 && <View style={{ height: 4 }} />}

            <View style={styles.divider} />

            {rowsFor(card).map((row) => (
              <Pressable
                key={row.label}
                onPress={() => open(row.href)}
                accessibilityRole="link"
                accessibilityLabel={`${row.label}: ${row.value}`}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: '#F0EDE6' }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{row.label.toUpperCase()}</Text>
                  <Text style={styles.rowValue} numberOfLines={1}>
                    {row.value}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable onPress={onCreateOwn} style={styles.footer} accessibilityRole="link">
          <Text style={styles.footerText}>Tarjeta digital · </Text>
          <Text style={styles.footerLink}>Crear la mía</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAPER },
  scroll: { paddingVertical: 32, paddingHorizontal: 20 },
  container: { width: '100%', maxWidth: 440, alignSelf: 'center' },

  card: {
    backgroundColor: '#FBFAF7',
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#111',
    shadowOpacity: 0.12,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: 10 },
  },
  band: { height: 8, backgroundColor: INK },
  body: { padding: 28, paddingTop: 32 },

  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  avatarText: { color: '#FFFFFF', fontSize: 28, fontWeight: '700' },
  name: { fontSize: 32, fontWeight: '800', color: INK, letterSpacing: -0.5, lineHeight: 38 },
  jobTitle: { fontSize: 17, color: MUTED, marginTop: 8 },
  company: { fontSize: 17, fontWeight: '700', color: INK, marginTop: 4 },

  divider: { height: 1, backgroundColor: '#E4E1DA', marginVertical: 24 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginHorizontal: -12,
    borderRadius: 12,
  },
  rowLabel: { fontSize: 11, fontWeight: '700', color: MUTED, letterSpacing: 0.8 },
  rowValue: { fontSize: 17, color: INK, marginTop: 3 },
  chevron: { fontSize: 24, color: '#B5B5B5', marginLeft: 12 },

  footer: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 24 },
  footerText: { fontSize: 13, color: MUTED },
  footerLink: { fontSize: 13, color: INK, fontWeight: '700', textDecorationLine: 'underline' },
});

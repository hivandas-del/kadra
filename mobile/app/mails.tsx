// E-mails : une ligne par client (dernier message en tête), en gras s'il a écrit sans être lu. Toucher = la conversation.
import { router, Stack } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { quand } from '../src/api';
import { C, Carte, Ic, T } from '../src/theme';
import { useApi } from '../src/useApi';

export default function Mails() {
  const bas = useSafeAreaInsets().bottom;
  const { data, charge, relire, erreur } = useApi<any[]>('mails');
  const fils = new Map<number, { cli: number; nom: string; m: any; non: number; n: number }>();
  for (const m of data || []) { // déjà du plus récent au plus ancien
    if (!m.cli) continue; // avis de Kadra à l'artisan : pas une conversation
    const f = fils.get(m.cli) || fils.set(m.cli, { cli: m.cli, nom: m.client_nom || m.de || m.a, m, non: 0, n: 0 }).get(m.cli)!;
    f.n++;
    if (m.sens === 'recu' && !m.lu) f.non++;
  }
  const liste = [...fils.values()];
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Stack.Screen options={{ title: 'E-mails' }} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: bas + 24 }} refreshControl={<RefreshControl refreshing={charge} onRefresh={relire} />}>
        {!!erreur && <T c={C.rouge}>{erreur}</T>}
        <Pressable onPress={() => router.push({ pathname: '/mail/[id]', params: { id: 'nouveau' } })}
          style={({ pressed }) => [{ flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bleu, borderRadius: 14, paddingVertical: 15, marginBottom: 14 }, pressed && { opacity: 0.85 }]}>
          <Ic n="edit_note" s={20} c={C.encre} /><T g c={C.encre}>Nouveau message</T>
        </Pressable>
        <Carte style={{ paddingVertical: 4 }}>
          {liste.map((f, i) => (
            <Pressable key={f.cli} onPress={() => router.push({ pathname: '/mail/[id]', params: { id: f.cli, nom: f.nom } })}
              style={({ pressed }) => [{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: C.trait }, pressed && { opacity: 0.6 }]}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: f.non ? C.nuit : C.clair, alignItems: 'center', justifyContent: 'center' }}>
                <T g c={f.non ? '#fff' : C.texte}>{(f.nom || '?').trim()[0]?.toUpperCase()}</T>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <T g={!f.non} x={!!f.non} lignes={1} style={{ flex: 1 }}>{f.nom}{f.n > 1 ? `  ·  ${f.n}` : ''}</T>
                  <T s={13} c={f.non ? C.texte : C.gris} g={!!f.non}>{quand(f.m.created_at)}</T>
                </View>
                <T s={14} g={!!f.non} lignes={1}>{f.m.sens === 'recu' ? '' : 'Vous : '}{f.m.sujet}</T>
                <T s={13} c={C.gris} lignes={2}>{String(f.m.corps || '').replace(/\s+/g, ' ')}</T>
              </View>
              <Ic n="chevron_right" s={18} c={C.gris} />
            </Pressable>
          ))}
          {!liste.length && !charge && <T c={C.gris} style={{ padding: 12, textAlign: 'center' }}>Pas encore d’e-mail échangé avec vos clients.</T>}
        </Carte>
      </ScrollView>
    </View>
  );
}

// Carte des visites : les rendez-vous qui ont une adresse, numérotés dans l'ordre des heures, et les chantiers en cours.
// La carte est la page carte.html du serveur (Leaflet + plan Esri, points à l'encre avec ?encre=1), les points passés dans l'adresse après #.
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';
import { API, api } from '../src/api';
import { C, Ic, T, feuille } from '../src/theme';
import { Segments, vibre } from '../src/ui';

const heure = (d?: string) => (d?.includes('T') ? d.slice(11, 16).replace(':', ' h ') : 'Journée');
const jourCourt = (d: string) => new Date(d.slice(0, 10) + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
const ouvrir = (u: string) => { vibre(); Linking.openURL(u); };
const route = (a: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(a)}`;

export default function Carte() {
  const ins = useSafeAreaInsets();
  const [jours, setJours] = useState('1');
  const [pts, setPts] = useState<any[] | null>(null);
  const [erreur, setErreur] = useState('');
  useEffect(() => { setPts(null); api(`carte?jours=${jours}`).then(setPts, e => { setErreur(e.message); setPts([]); }); }, [jours]);
  const rdv = (pts || []).filter(p => p.k === 'rdv'), chs = (pts || []).filter(p => p.k === 'chantier');
  const perdus = (pts || []).filter(p => p.lat == null).length;
  // Tournée : tous les rendez-vous dans l'ordre (Google Maps prend jusqu'à 9 étapes).
  const tournee = rdv.length > 1 ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(rdv.at(-1).adresse)}&waypoints=${rdv.slice(0, -1).slice(0, 9).map(p => encodeURIComponent(p.adresse)).join('|')}` : '';
  const autre = (u: string) => !u.startsWith(API) && !u.startsWith('about:');

  const n = rdv.length;
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Stack.Screen options={{ title: 'Carte des visites' }} />
      <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
        <Segments choix={[['1', 'Aujourd’hui'], ['2', '+ demain'], ['7', '7 jours']]} v={jours} set={setJours} />
      </View>
      {/* La carte d'un bord à l'autre, comme une appli de plans */}
      <View style={{ height: '40%', backgroundColor: C.trait, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.trait }}>
        {pts ? (
          <WebView key={jours + pts.length} source={{ uri: `${API}/carte.html?encre=1${C.sombre ? '&nuit=1' : ''}#${encodeURIComponent(JSON.stringify(pts))}` }} style={{ flex: 1, backgroundColor: C.trait }}
            onShouldStartLoadWithRequest={r => (autre(r.url) ? (Linking.openURL(r.url), false) : true)} onOpenWindow={e => Linking.openURL(e.nativeEvent.targetUrl)} />
        ) : <ActivityIndicator color={C.texte} style={{ flex: 1 }} />}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: ins.bottom + 24 }}>
        {!!erreur && <T c={C.rouge}>{erreur}</T>}
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <T x s={20}>{pts ? (n ? `${n} arrêt${n > 1 ? 's' : ''}` : 'Aucun arrêt') : ' '}</T>
          {!!tournee && <Pressable onPress={() => ouvrir(tournee)} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Ic n="navigation" s={16} /><T g s={15}>Faire la tournée</T></Pressable>}
        </View>
        {pts && !n && <T c={C.gris}>Aucun rendez-vous avec une adresse sur cette période.</T>}
        {/* Les arrêts dans l'ordre, reliés par un trait comme un trajet */}
        {n > 0 && (
          <View style={st.liste}>
            {rdv.map((p, i) => (
              <View key={'r' + p.id} style={{ flexDirection: 'row', gap: 14 }}>
                <View style={{ alignItems: 'center', width: 28 }}>
                  <View style={[st.num, p.lat == null && { backgroundColor: C.trait }]}><T g s={13} c={p.lat == null ? C.gris : C.encre}>{i + 1}</T></View>
                  {i < n - 1 && <View style={st.trajet} />}
                </View>
                <View style={{ flex: 1, paddingBottom: i < n - 1 ? 18 : 4, gap: 2 }}>
                  <T s={13} g c={C.gris}>{jours !== '1' ? `${jourCourt(p.quand)}, ` : ''}{heure(p.quand)}</T>
                  <T g s={16} lignes={2}>{p.t}</T>
                  <T s={13} c={C.gris} lignes={2}>{p.adresse.replace(/\n/g, ', ')}{p.lat == null ? ' (introuvable sur la carte)' : ''}</T>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <Pressable onPress={() => ouvrir(route(p.adresse))} style={({ pressed }) => [st.btn, st.btnPlein, pressed && { opacity: 0.8 }]}><Ic n="navigation" s={15} c={C.encre} /><T g s={14} c={C.encre}>Partir</T></Pressable>
                    {!!p.tel && <Pressable onPress={() => ouvrir(`tel:${p.tel.replace(/\s/g, '')}`)} style={({ pressed }) => [st.btn, pressed && { opacity: 0.6 }]}><Ic n="call" s={15} /><T g s={14}>Appeler</T></Pressable>}
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
        {chs.length > 0 && <T g s={14} c={C.gris} style={{ marginTop: 6, marginLeft: 4 }}>Chantiers en cours</T>}
        {chs.length > 0 && (
          <View style={st.liste}>
            {chs.map((p, i) => (
              <Pressable key={'c' + p.id} onPress={() => ouvrir(route(p.adresse))} style={({ pressed }) => [{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 10 }, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.trait }, pressed && { opacity: 0.6 }]}>
                <View style={{ width: 28, alignItems: 'center' }}><Ic n="construction" s={18} c={C.gris} /></View>
                <View style={{ flex: 1 }}>
                  <T g lignes={1}>{p.t}</T>
                  <T s={13} c={C.gris} lignes={1}>{p.qui ? `${p.qui} · ` : ''}{p.adresse.replace(/\n/g, ', ')}</T>
                </View>
                <Ic n="chevron_right" s={16} c={C.gris} />
              </Pressable>
            ))}
          </View>
        )}
        {perdus > 0 && <T s={13} c={C.gris}>{perdus} adresse{perdus > 1 ? 's' : ''} introuvable{perdus > 1 ? 's' : ''} sur la carte : vérifiez-la sur la fiche.</T>}
      </ScrollView>
    </View>
  );
}
const st = feuille(() => StyleSheet.create({
  liste: { backgroundColor: C.carte, borderRadius: 16, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.bleu, alignItems: 'center', justifyContent: 'center' },
  trajet: { flex: 1, width: 2, backgroundColor: C.trait, marginVertical: 4 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: C.trait },
  btnPlein: { backgroundColor: C.bleu, borderColor: C.bleu },
}));

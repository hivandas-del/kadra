// Notes de chantier : sur place, l'artisan dicte ce qu'il voit (mesures, travaux, matériaux) ; il en fera le devis plus tard.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../src/api';
import { useMicro } from '../src/micro';
import { Bouton, C, Carte, F, Ic, T, feuille } from '../src/theme';
import { useApi } from '../src/useApi';

const quand = (d: string) => { const n = Math.round((Date.now() - +new Date(d.replace(' ', 'T') + (d.includes('Z') ? '' : 'Z'))) / 864e5); return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : `il y a ${n} jours`; };

export default function Notes() {
  const bas = useSafeAreaInsets().bottom;
  const me = useApi<any>('me');
  const notes = useApi<any[]>('notes');
  const chantiers = useApi<any[]>('chantiers');
  const micro = useMicro(me.data?.user?.langue || 'fr-FR');
  const { chantier } = useLocalSearchParams<{ chantier?: string }>();
  const [pour, setPour] = useState<number | null>(chantier ? +chantier : null);
  const [charge, setCharge] = useState(false);
  const ouverts = (chantiers.data || []).filter(c => c.statut !== 'termine');
  const liste = (notes.data || []).slice().sort((a, b) => b.id - a.id);

  const garder = async () => {
    micro.arreter();
    if (!micro.texte.trim()) return;
    setCharge(true);
    try { await api('notes', { texte: micro.texte.trim(), chantier_id: pour }); micro.setTexte(''); notes.relire(); }
    catch (e: any) { Alert.alert('Note pas gardée', e.message); }
    finally { setCharge(false); }
  };
  // Le devis repart de toutes les notes du même chantier (ou client).
  const devis = (n: any) => {
    const soeurs = liste.filter(x => (n.chantier_id ? x.chantier_id === n.chantier_id : n.cli ? x.cli === n.cli : x.id === n.id));
    const qui = n.client_nom ? `Client : ${n.client_nom}. ` : '';
    router.push({ pathname: '/dicter', params: { texte: qui + soeurs.reverse().map(x => x.texte).join('\n') } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Stack.Screen options={{ title: 'Notes de chantier' }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: bas + 24 }} keyboardShouldPersistTaps="handled">
        <Carte style={{ gap: 12 }}>
          <Pressable onPress={micro.basculer} style={[st.micro, micro.ecoute && { backgroundColor: C.rouge }]}>
            <Ic n={micro.ecoute ? 'stop' : 'mic'} s={22} c={C.encre} />
            <T g c={C.encre}>{micro.ecoute ? 'Terminer' : 'Dicter une note'}</T>
          </Pressable>
          <TextInput multiline value={micro.texte + (micro.enCours ? ` ${micro.enCours}` : '')} onChangeText={micro.setTexte} editable={!micro.ecoute}
             style={st.champ} />
          {!!micro.erreur && <T c={C.rouge}>{micro.erreur}</T>}
          {ouverts.length > 0 && <>
            <T s={13} g c={C.gris}>Pour quel chantier ?</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {[{ id: null, nom: 'Aucun' }, ...ouverts].map(c => (
                <Pressable key={String(c.id)} onPress={() => setPour(c.id)} style={[st.puce, pour === c.id && { backgroundColor: C.bleu, borderColor: C.bleu }]}>
                  <T s={13} g c={pour === c.id ? C.encre : C.texte}>{c.nom}</T>
                </Pressable>
              ))}
            </ScrollView>
          </>}
          <Bouton titre="Garder la note" ic="check" onPress={garder} charge={charge} style={!micro.texte.trim() && { opacity: 0.4 }} />
        </Carte>

        {liste.map(n => (
          <Carte key={n.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <T g s={14} c={C.bleu} lignes={1} style={{ flex: 1 }}>{n.chantier_nom || n.client_nom || 'Note libre'}</T>
              <T s={13} c={C.gris}>{quand(n.created_at || '')}</T>
            </View>
            <T>{n.texte}</T>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6, alignItems: 'center' }}>
              <Pressable onPress={() => devis(n)} style={st.puceBleue}><Ic n="description" s={16} c={C.bleu} /><T s={13} g c={C.bleu}>Faire le devis</T></Pressable>
              <View style={{ flex: 1 }} />
              <Pressable hitSlop={10} accessibilityLabel="Supprimer la note"
                onPress={() => Alert.alert('Supprimer cette note ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: async () => { await api(`notes/${n.id}`, undefined, 'DELETE').catch(e => Alert.alert('', e.message)); notes.relire(); } }])}>
                <Ic n="delete" s={20} c={C.gris} />
              </Pressable>
            </View>
          </Carte>
        ))}
        {!liste.length && !notes.charge && <T c={C.gris} style={{ textAlign: 'center', marginTop: 8 }}>Pas encore de note. Sur le chantier, dictez ce que vous voyez : vous en ferez le devis plus tard.</T>}
      </ScrollView>
    </View>
  );
}
const st = feuille(() => StyleSheet.create({
  micro: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bleu, borderRadius: 14, paddingVertical: 15 },
  champ: { minHeight: 100, backgroundColor: C.champ, borderRadius: 16, padding: 14, fontFamily: F.r, fontSize: 16, color: C.texte, textAlignVertical: 'top' },
  puce: { borderRadius: 10, borderWidth: 1, borderColor: C.trait, paddingHorizontal: 14, paddingVertical: 8 },
  puceBleue: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.clair, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
}));

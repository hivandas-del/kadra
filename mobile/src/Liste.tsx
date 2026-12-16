import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, dateFr, etat, euros } from './api';
import { C, Carte, Ic, Pastille, T } from './theme';
import { Puces } from './ui';
import { useApi } from './useApi';

export default function Liste({ type, titre }: { type: 'devis' | 'facture'; titre: string }) {
  const { data, erreur, charge, relire } = useApi<any[]>(`documents?type=${type}`);
  const [occupe, setOccupe] = useState(false);
  // Nouveau devis = à la voix ; nouvelle facture (dépannage, sans devis) = feuille vide, remplie ensuite à la voix ou au doigt.
  const nouveau = async () => {
    if (type === 'devis') return router.push('/devis-voix');
    setOccupe(true);
    try {
      const d = await api('documents', { type: 'facture', data: { client: { nom: '', adresse: '', email: '', tel: '' }, objet: '', adresse_chantier: '', remise_pct: 0, acompte_pct: 0, notes: '', lignes: [{ type: 'ligne', designation: '', description: '', qte: 1, unite: 'u', pu: 0, tva: 10 }] } });
      router.push(`/doc/${d.id}`);
    } catch (e: any) { Alert.alert('Impossible', e.message); } finally { setOccupe(false); }
  };
  const [filtre, setFiltre] = useState('');
  const tous = (data || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id);
  // Groupe d'un document pour les filtres (les avoirs et « payée en partie » rejoignent un groupe plus large).
  const groupe = (d: any) => { const t = etat(d).t; return t.startsWith('Avoir') ? 'Avoirs' : t === 'Payée en partie' ? 'À payer' : t; };
  const ordre = type === 'devis' ? ['Brouillon', 'Envoyé', 'Accepté', 'Refusé'] : ['À payer', 'En retard', 'Payée', 'Brouillon', 'Avoirs'];
  const nb = (g: string) => tous.filter(d => groupe(d) === g).length;
  const choix: [string, string][] = [['', `Tous · ${tous.length}`], ...ordre.filter(nb).map(g => [g, `${g === 'Brouillon' ? 'Brouillons' : g === 'Payée' ? 'Payées' : g === 'Envoyé' ? 'Envoyés' : g === 'Accepté' ? 'Acceptés' : g === 'Refusé' ? 'Refusés' : g} · ${nb(g)}`] as [string, string])];
  const docs = filtre ? tous.filter(d => groupe(d) === filtre) : tous;
  const somme = (l: any[], f: (d: any) => number) => l.reduce((t, d) => t + f(d), 0);
  let resume = '';
  if (type === 'devis') {
    const att = tous.filter(d => d.statut === 'envoye');
    resume = att.length ? `${att.length} devis sans réponse · ${euros(somme(att, d => d.total_ttc))} en attente` : 'Aucun devis en attente de réponse';
  } else {
    const reste = (d: any) => Math.max(0, d.total_ttc - (d.regle || 0));
    const ap = tous.filter(d => ['À payer', 'En retard'].includes(groupe(d)));
    const ret = somme(ap.filter(d => groupe(d) === 'En retard'), reste);
    const tot = somme(ap, reste);
    resume = !ap.length ? 'Tout est encaissé' : ret >= tot - 0.005 ? `${euros(tot)} à encaisser, tout en retard` : `${euros(tot)} à encaisser${ret > 0 ? `, dont ${euros(ret)} en retard` : ''}`;
  }
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.fond }}>
      <FlatList
        data={docs}
        keyExtractor={d => String(d.id)}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        refreshControl={<RefreshControl refreshing={charge} onRefresh={relire} />}
        ListHeaderComponent={<>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <T x s={30}>{titre}</T>
            <Pressable onPress={nouveau} disabled={occupe} hitSlop={8} accessibilityLabel={type === 'devis' ? 'Nouveau devis' : 'Nouvelle facture'} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.carte, opacity: occupe ? 0.5 : 1 }}><Ic n="add" s={26} /></Pressable>
          </View>
          {!!tous.length && <T c={C.gris} style={{ marginBottom: 12 }}>{resume}</T>}
          {choix.length > 2 && <View style={{ marginBottom: 6, marginHorizontal: -16 }}><Puces choix={choix} v={filtre} set={setFiltre} pad={16} /></View>}
          </>}
        ListEmptyComponent={<T c={erreur ? C.rouge : C.gris}>{erreur || (charge ? '' : 'Rien pour l’instant.')}</T>}
        renderItem={({ item: d }) => {
          const e = etat(d);
          return (
            <Pressable onPress={() => router.push(`/doc/${d.id}`)}>
              <Carte>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <T x s={17} lignes={1} style={{ flex: 1 }}>{d.numero || (type === 'facture' ? 'Facture brouillon' : 'Brouillon')}</T>
                  <T x s={17}>{euros(d.total_ttc)}</T>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 2 }}>
                  <T g c={C.texte} lignes={1} style={{ flex: 1, opacity: 0.75 }}>{d.client_nom || d.data?.client?.nom || 'Sans client'}</T>
                  <Pastille {...e} />
                </View>
                <T s={13} c={C.gris} lignes={2} style={{ marginTop: 4 }}>{[dateFr(d.date), d.data?.objet].filter(Boolean).join(' · ')}</T>
              </Carte>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

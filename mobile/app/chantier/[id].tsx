// Fiche chantier : photo, avancement en un toucher, argent (prix, payé, reste), adresse, client, notes.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Linking, StyleSheet, View } from 'react-native';
import { api, API, entete, euros } from '../../src/api';
import { C, T, feuille } from '../../src/theme';
import { Action, Bloc, Page, Rang, Segments } from '../../src/ui';
import { useApi } from '../../src/useApi';
import { Barre } from '../chantiers';

const NIVEAUX = [0, 25, 50, 75, 100];
const fr = (d: string) => d.split('-').reverse().join('/');
const STATUTS: [string, string][] = [['a_venir', 'À venir'], ['en_cours', 'En cours'], ['suspendu', 'Suspendu'], ['termine', 'Terminé']];

export default function Chantier() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: c, relire, charge } = useApi<any>(`chantiers/${id}`);
  const notes = useApi<any[]>(`notes?chantier_id=${id}`);
  const [occupe, setOccupe] = useState(false);
  if (!c) return <Page titre="">{null}</Page>;
  const retard = c.statut !== 'termine' && c.date_fin_prevue && c.date_fin_prevue < new Date().toISOString().slice(0, 10);
  const changer = async (v: any) => {
    setOccupe(true);
    try { await api(`chantiers/${id}`, v, 'PUT'); relire(); } catch (e: any) { Alert.alert('Pas enregistré', e.message); } finally { setOccupe(false); }
  };
  const avancer = (n: number) => n === 100 && c.statut !== 'termine'
    ? Alert.alert('Travaux terminés ?', 'Le chantier passe en « Terminé ».', [{ text: 'Pas encore', style: 'cancel', onPress: () => changer({ avancement: 100 }) }, { text: 'Oui, terminé', onPress: () => changer({ avancement: 100, statut: 'termine', date_fin_reelle: new Date().toISOString().slice(0, 10) }) }])
    : changer({ avancement: n, ...(c.statut === 'a_venir' && n > 0 && { statut: 'en_cours' }) });
  const jours = c.date_fin_prevue ? Math.round((new Date(c.date_fin_prevue + 'T12:00').getTime() - new Date(new Date().toISOString().slice(0, 10) + 'T12:00').getTime()) / 864e5) : null;
  const fin = c.statut === 'termine' ? (c.date_fin_reelle ? `Terminé le ${fr(c.date_fin_reelle)}` : 'Terminé')
    : jours == null ? 'Pas de date de fin prévue' : jours < 0 ? `${-jours} jour${jours < -1 ? 's' : ''} de retard (fin prévue le ${fr(c.date_fin_prevue)})`
    : jours === 0 ? 'Fin prévue aujourd’hui' : `Fin prévue le ${fr(c.date_fin_prevue)}, dans ${jours} jour${jours > 1 ? 's' : ''}`;
  const paye = c.budget > 0 ? Math.min(100, (c.encaisse / c.budget) * 100) : 0;
  return (
    <Page titre="" charge={charge} relire={relire}>
      {c.photo_id ? <Image source={{ uri: `${API}/api/photos/${c.photo_id}/image`, headers: entete() }} style={{ height: 200, borderRadius: 16 }} resizeMode="cover" /> : null}
      <View style={{ gap: 2, paddingHorizontal: 4 }}>
        <T s={14} c={C.gris}>{c.client_nom || 'Sans client'}</T>
        <T x s={26} style={{ letterSpacing: -0.5 }}>{c.nom}</T>
      </View>

      {/* Avancement : un chiffre, une phrase, une barre, et le choix en un toucher */}
      <View style={st.carte}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <T x s={34} style={{ letterSpacing: -1, fontVariant: ['tabular-nums'] }}>{c.avancement || 0} %</T>
          <T s={15} c={C.gris}>fait</T>
        </View>
        <T s={14} c={retard ? C.orange : C.gris} g={!!retard}>{fin}</T>
        <Barre v={c.avancement} retard={retard} />
        <View style={{ marginTop: 10, opacity: occupe ? 0.5 : 1 }}>
          <Segments choix={NIVEAUX.map(n => [String(n), `${n} %`] as [string, string])} v={String(c.avancement || 0)} set={k => !occupe && avancer(+k)} />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Action ic="navigation" t="Itinéraire" off={!c.adresse} onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.adresse)}`)} />
        <Action ic="person" t="Client" off={!c.client_id} onPress={() => router.push(`/client/${c.client_id}`)} />
        <Action ic="description" t="Devis" off={!c.devis_id} onPress={() => router.push(`/doc/${c.devis_id}`)} />
        <Action ic="sticky_note_2" t="Note" onPress={() => router.push({ pathname: '/notes', params: { chantier: id } })} />
      </View>

      <Bloc titre="Argent">
        <View style={{ paddingVertical: 14, gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T g>Payé {euros(c.encaisse)}</T><T c={C.gris}>sur {euros(c.budget)}</T>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.trait }}><View style={{ height: 6, borderRadius: 3, width: `${paye}%`, backgroundColor: C.vert }} /></View>
        </View>
        <Rang t="Reste à payer" droite={<T g c={c.budget - c.encaisse > 0 ? C.rouge : C.texte}>{euros(Math.max(0, c.budget - c.encaisse))}</T>} />
        {c.depenses > 0 && <Rang t="Dépenses (HT)" droite={<T g>{euros(c.depenses)}</T>} />}
      </Bloc>

      <Bloc titre="État">
        <View style={{ paddingVertical: 12 }}><Segments choix={STATUTS} v={c.statut} set={k => changer({ statut: k })} /></View>
        {[['Adresse', c.adresse?.replace(/\n/g, ', ')], ['Début', c.date_debut && fr(c.date_debut)], ['Fin prévue', c.date_fin_prevue && fr(c.date_fin_prevue)]].filter(([, v]) => v).map(([l, v]) => (
          <Rang key={l} t={l as string} droite={<T c={C.gris} lignes={2} style={{ maxWidth: '62%', textAlign: 'right' }}>{v}</T>} />
        ))}
      </Bloc>
      {!!notes.data?.length && (
        <Bloc titre="Notes">
          {notes.data.map((n, i) => <Rang key={n.id} premier={i === 0} t={n.texte} entier />)}
        </Bloc>
      )}
    </Page>
  );
}
const st = feuille(() => StyleSheet.create({
  carte: { backgroundColor: C.carte, borderRadius: 16, padding: 16, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait },
}));

// Fiche client : appeler / e-mail / itinéraire en un geste, puis ses devis et factures, ses chantiers, ses rendez-vous.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { dateFr, etat, euros } from '../../src/api';
import { Bouton, C, Pastille, T } from '../../src/theme';
import { Action, Bloc, Initiale, Page, Rang } from '../../src/ui';
import { useApi } from '../../src/useApi';
import { FicheClient } from '../clients';

const maps = (a: string) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`);

export default function Client() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useApi<any>(`clients/${id}`);
  const docs = useApi<any[]>(`documents?client_id=${id}`);
  const ch = useApi<any[]>(`chantiers?client_id=${id}`);
  const [modif, setModif] = useState(false);
  const x = c.data || {};
  const liste = (docs.data || []).filter(d => d.type !== 'modele').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const doit = liste.filter(d => d.type === 'facture' && d.numero && d.kind !== 'avoir').reduce((s, d) => s + Math.max(0, d.total_ttc - d.regle), 0);
  return (
    <Page titre="" charge={c.charge} relire={() => { c.relire(); docs.relire(); ch.relire(); }}
      bas={<Bouton titre="Nouveau devis pour ce client" ic="mic" onPress={() => router.push({ pathname: '/devis-voix', params: { texte: `Client : ${x.nom}. ` } })} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4 }}>
        <Initiale nom={x.nom} taille={52} plein />
        <View style={{ flex: 1, gap: 4 }}>
          <T x s={24} style={{ letterSpacing: -0.5 }} lignes={2}>{x.nom}</T>
          {doit > 0 ? <Pastille t={`Vous doit ${euros(doit)}`} c="rouge" /> : !!liste.length && <T s={13} c={C.gris}>{liste.length} document{liste.length > 1 ? 's' : ''}</T>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Action ic="call" t="Appeler" off={!x.tel} onPress={() => Linking.openURL(`tel:${x.tel}`)} />
        <Action ic="mail" t="E-mail" off={!x.email} onPress={() => router.push({ pathname: '/mail/[id]', params: { id, nom: x.nom } })} />
        <Action ic="navigation" t="Itinéraire" off={!x.adresse} onPress={() => maps(x.adresse)} />
        <Action ic="edit_note" t="Modifier" onPress={() => setModif(true)} />
      </View>
      <Bloc>
        {[['call', x.tel], ['mail', x.email], ['place', x.adresse], ['business', x.siret && `SIRET ${x.siret}`]].filter(([, v]) => v).map(([ic, v], i) => (
          <Rang key={ic} premier={i === 0} ic={ic as any} t={String(v).replace(/\n/g, ', ')} />
        ))}
      </Bloc>
      <Bloc titre="Devis et factures">
        {liste.map((d, i) => (
          <Rang key={d.id} premier={i === 0} t={`${d.numero || 'Brouillon'} · ${euros(d.total_ttc)}`} s={[dateFr(d.date), d.data?.objet].filter(Boolean).join(' · ')}
            droite={<Pastille {...etat(d)} />} onPress={() => router.push(`/doc/${d.id}`)} />
        ))}
        {!liste.length && <T c={C.gris} style={{ paddingVertical: 12 }}>Aucun document.</T>}
      </Bloc>
      {!!ch.data?.length && (
        <Bloc titre="Chantiers">
          {ch.data.map((h, i) => <Rang key={h.id} premier={i === 0} t={h.nom} s={h.statut === 'termine' ? 'Terminé' : `${h.avancement || 0} % fait`} onPress={() => router.push(`/chantier/${h.id}`)} />)}
        </Bloc>
      )}
      {modif && <FicheClient c={x} ouvert fermer={() => setModif(false)} fini={() => c.relire()} />}
    </Page>
  );
}

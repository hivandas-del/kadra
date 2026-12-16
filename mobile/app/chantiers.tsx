// Chantiers rangés par urgence : en cours (retards d'abord), à venir, terminés.
import { router } from 'expo-router';
import { View } from 'react-native';
import { euros } from '../src/api';
import { C, T } from '../src/theme';
import { Bloc, Page, Rang } from '../src/ui';
import { useApi } from '../src/useApi';

const auj = () => new Date().toISOString().slice(0, 10);
export const Barre = ({ v, retard }: { v: number; retard?: boolean }) => (
  <View style={{ height: 6, borderRadius: 3, backgroundColor: C.trait, marginTop: 6 }}>
    <View style={{ height: 6, borderRadius: 3, width: `${Math.min(100, v || 0)}%`, backgroundColor: retard ? C.orange : C.texte }} />
  </View>
);

export default function Chantiers() {
  const { data, charge, relire } = useApi<any[]>('chantiers');
  const tous = data || [];
  const retard = (c: any) => c.statut !== 'termine' && c.date_fin_prevue && c.date_fin_prevue < auj();
  const groupes: [string, any[]][] = [
    ['En cours', tous.filter(c => c.statut === 'en_cours' || c.statut === 'suspendu').sort((a, b) => +retard(b) - +retard(a))],
    ['À venir', tous.filter(c => c.statut === 'a_venir').sort((a, b) => (a.date_debut || '').localeCompare(b.date_debut || ''))],
    ['Terminés', tous.filter(c => c.statut === 'termine')],
  ];
  return (
    <Page titre="Chantiers" charge={charge} relire={relire}>
      {groupes.filter(([, l]) => l.length).map(([t, l]) => (
        <Bloc key={t} titre={`${t} · ${l.length}`}>
          {l.map((c, i) => (
            <View key={c.id}>
              <Rang premier={i === 0} t={c.nom} onPress={() => router.push(`/chantier/${c.id}`)}
                s={`${c.client_nom || ''}${c.statut === 'termine' ? '' : retard(c) ? ' · en retard' : c.date_fin_prevue ? ` · fin le ${c.date_fin_prevue.split('-').reverse().slice(0, 2).join('/')}` : ''}`}
                droite={<T g s={14} c={retard(c) ? C.orange : C.gris}>{c.statut === 'a_venir' ? euros(c.budget) : `${c.avancement || 0} %`}</T>} />
              {c.statut === 'en_cours' && <View style={{ marginTop: -6, marginBottom: 10 }}><Barre v={c.avancement} retard={retard(c)} /></View>}
            </View>
          ))}
        </Bloc>
      ))}
      {!tous.length && !charge && <T c={C.gris} style={{ textAlign: 'center' }}>Un chantier se crée tout seul quand un client signe un devis.</T>}
    </Page>
  );
}

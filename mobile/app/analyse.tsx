// Analyse : chiffre d'affaires de l'année, devis signés, qui paie bien ou mal, ce que rapporte une journée de chantier.
import { StyleSheet, View } from 'react-native';
import { euros } from '../src/api';
import { C, T } from '../src/theme';
import { Bloc, Page, Rang } from '../src/ui';
import { useApi } from '../src/useApi';

export default function Analyse() {
  const { data: a, charge, relire, erreur } = useApi<any>('analyse');
  const an = String(new Date().getFullYear());
  const ca = (a?.ca || []).filter(([d]: any) => d.startsWith(an)).reduce((s: number, [, v]: any) => s + v, 0);
  const caAvant = (a?.ca || []).filter(([d]: any) => d.startsWith(String(+an - 1)) && d.slice(5) <= new Date().toISOString().slice(5, 10)).reduce((s: number, [, v]: any) => s + v, 0);
  const pct = caAvant ? Math.round((ca / caAvant - 1) * 100) : null;
  const NOTE: any = { bon: ['Paie bien', C.vert], moyen: ['Paie en retard', C.orange], mauvais: ['Mauvais payeur', C.rouge] };
  return (
    <Page titre="Analyse" charge={charge} relire={relire}>
      {!!erreur && <T c={C.rouge}>{erreur}</T>}
      {a && <>
        <View style={{ backgroundColor: C.nuit, borderRadius: 16, padding: 18 }}>
          <T s={14} c="rgba(255,255,255,.65)">Chiffre d’affaires {an} (HT)</T>
          <T x s={34} c="#fff">{euros(ca)}</T>
          {pct !== null && <T g s={14} c={pct >= 0 ? '#9FD8B4' : '#F4B5A8'}>{pct >= 0 ? '+' : ''}{pct} % par rapport à l’an dernier à la même date</T>}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[['Devis signés', a.devis.envoyes ? `${Math.round((a.devis.signes / a.devis.envoyes) * 100)} %` : '–', `${a.devis.signes} sur ${a.devis.envoyes}`], ['Signés en', a.devis.jours_signature != null ? `${Math.round(a.devis.jours_signature)} j` : '–', 'en moyenne']].map(([l, v, s]) => (
            <View key={l} style={{ flex: 1, backgroundColor: C.carte, borderRadius: 16, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait }}>
              <T s={13} g c={C.gris}>{l}</T><T x s={26}>{v}</T><T s={13} c={C.gris}>{s}</T>
            </View>
          ))}
        </View>
        <Bloc titre="Vos clients">
          {a.clients.slice(0, 15).map((c: any, i: number) => (
            <Rang key={c.id ?? c.nom} premier={i === 0} t={c.nom} s={`${euros(c.ht)} HT facturés${c.reste > 0 ? ` · doit ${euros(c.reste)}` : ''}${c.delai != null ? ` · paie en ${Math.round(c.delai)} j` : ''}`}
              droite={NOTE[c.note] ? <T g s={13} c={NOTE[c.note][1]}>{NOTE[c.note][0]}</T> : undefined} />
          ))}
        </Bloc>
        {a.chantiers.some((c: any) => c.par_jour) && (
          <Bloc titre="Ce que rapporte une journée de chantier">
            {a.chantiers.filter((c: any) => c.par_jour).sort((x: any, y: any) => y.par_jour - x.par_jour).slice(0, 10).map((c: any, i: number) => (
              <Rang key={c.id} premier={i === 0} t={c.nom} s={`${c.duree} jours${c.retard ? ` · ${c.retard} j de retard` : ''}`} droite={<T g>{euros(c.par_jour)} / j</T>} />
            ))}
          </Bloc>
        )}
      </>}
    </Page>
  );
}

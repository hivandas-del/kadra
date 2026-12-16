// Catalogue : vos prestations et leurs prix habituels (repris par Kadra quand vous dictez un devis).
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { api, euros } from '../src/api';
import { Bouton, C, T } from '../src/theme';
import { Bloc, Page, Puces, Rang, Recherche, Saisie, Tiroir } from '../src/ui';
import { useApi } from '../src/useApi';

const UNITES: [string, string][] = [['u', 'u'], ['m²', 'm²'], ['ml', 'ml'], ['m³', 'm³'], ['h', 'heure'], ['j', 'jour'], ['forfait', 'forfait'], ['ens', 'ens']];
const TVA: [string, string][] = [['0', '0 %'], ['5.5', '5,5 %'], ['10', '10 %'], ['20', '20 %']];
const nombre = (s: string) => +String(s || '').replace(',', '.').replace(/[^\d.]/g, '') || 0;

export default function Catalogue() {
  const { data, charge, relire } = useApi<any[]>('catalog');
  const [q, setQ] = useState('');
  const [f, setF] = useState<any>(null);
  const [occupe, setOccupe] = useState(false);
  const liste = (data || []).filter(p => `${p.designation} ${p.description}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.designation.localeCompare(b.designation, 'fr'));
  const enregistrer = async () => {
    if (!f.designation?.trim()) return Alert.alert('', 'Donnez un nom à la prestation.');
    setOccupe(true);
    try {
      const corps = { designation: f.designation, description: f.description || '', unite: f.unite || 'u', pu: nombre(f.pu), tva: +f.tva || 10 };
      f.id ? await api(`catalog/${f.id}`, corps, 'PUT') : await api('catalog', corps);
      setF(null); relire();
    } catch (e: any) { Alert.alert('Pas enregistrée', e.message); } finally { setOccupe(false); }
  };
  const v = (k: string) => ({ v: f?.[k] ?? '', set: (x: string) => setF({ ...f, [k]: x }) });
  return (
    <Page titre="Catalogue" charge={charge} relire={relire} bas={<Bouton titre="Nouvelle prestation" ic="add" onPress={() => setF({ unite: 'u', tva: '10' })} />}>
      <Recherche v={q} set={setQ} />
      <Bloc>
        {liste.map((p, i) => (
          <Rang key={p.id} premier={i === 0} t={p.designation} s={p.description} droite={<T g>{euros(p.pu)} / {p.unite}</T>}
            onPress={() => setF({ ...p, pu: String(p.pu), tva: String(p.tva) })} />
        ))}
        {!liste.length && !charge && <T c={C.gris} style={{ paddingVertical: 14, textAlign: 'center' }}>Pas encore de prestation.</T>}
      </Bloc>
      {f && (
        <Tiroir ouvert fermer={() => setF(null)} titre={f.id ? 'Prestation' : 'Nouvelle prestation'} ok={enregistrer} charge={occupe}
          suppr={f.id ? () => Alert.alert('Supprimer cette prestation ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: async () => { await api(`catalog/${f.id}`, undefined, 'DELETE').catch(e => Alert.alert('', e.message)); setF(null); relire(); } }]) : undefined}>
          <Saisie l="Prestation" {...v('designation')} autoFocus={!f.id} />
          <Saisie l="Détail" {...v('description')} multiline />
          <View style={{ width: '50%' }}><Saisie l="Prix HT (€)" {...v('pu')} keyboardType="decimal-pad" /></View>
          <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>Unité</T>
          <Puces choix={UNITES} v={f.unite || 'u'} set={u => setF({ ...f, unite: u })} />
          <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>TVA</T>
          <Puces choix={TVA} v={String(f.tva ?? '10')} set={t => setF({ ...f, tva: t })} />
        </Tiroir>
      )}
    </Page>
  );
}

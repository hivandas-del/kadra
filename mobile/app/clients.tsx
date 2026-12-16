// Clients : recherche, liste (A à Z), « Nouveau client ». Toucher = la fiche.
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { api } from '../src/api';
import { Bouton, C, T } from '../src/theme';
import { Bloc, Initiale, Page, Rang, Recherche, Saisie, Tiroir } from '../src/ui';
import { useApi } from '../src/useApi';

export function FicheClient({ c, ouvert, fermer, fini }: { c?: any; ouvert: boolean; fermer: () => void; fini: (id: number) => void }) {
  const [f, setF] = useState<any>(c || {});
  const [charge, setCharge] = useState(false);
  const v = (k: string) => ({ v: f[k] || '', set: (x: string) => setF({ ...f, [k]: x }) });
  const ok = async () => {
    if (!f.nom?.trim()) return Alert.alert('', 'Le nom du client est obligatoire.');
    setCharge(true);
    try { const r = c?.id ? await api(`clients/${c.id}`, f, 'PUT') : await api('clients', f); fermer(); fini(r.id || c?.id); }
    catch (e: any) { Alert.alert('Pas enregistré', e.message); } finally { setCharge(false); }
  };
  return (
    <Tiroir ouvert={ouvert} fermer={fermer} titre={c?.id ? 'Modifier le client' : 'Nouveau client'} ok={ok} charge={charge}>
      <Saisie l="Nom" {...v('nom')} autoFocus={!c?.id} />
      <Saisie l="Téléphone" {...v('tel')} keyboardType="phone-pad" />
      <Saisie l="E-mail" {...v('email')} keyboardType="email-address" autoCapitalize="none" />
      <Saisie l="Adresse" {...v('adresse')} multiline />
      <Saisie l="SIRET (entreprise)" {...v('siret')} keyboardType="number-pad" />
    </Tiroir>
  );
}

export default function Clients() {
  const { data, charge, relire } = useApi<any[]>('clients');
  const [q, setQ] = useState('');
  const [neuf, setNeuf] = useState(false);
  const liste = (data || []).filter(c => `${c.nom} ${c.email} ${c.tel} ${c.adresse}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  return (
    <Page titre="Clients" charge={charge} relire={relire} bas={<Bouton titre="Nouveau client" ic="add" onPress={() => setNeuf(true)} />}>
      <Recherche v={q} set={setQ} />
      <Bloc>
        {liste.map((c, i) => (
          <Rang key={c.id} premier={i === 0} gauche={<Initiale nom={c.nom} />} t={c.nom} s={[c.tel, (c.adresse || '').split('\n').pop()].filter(Boolean).join(' · ') || c.email} onPress={() => router.push(`/client/${c.id}`)} />
        ))}
        {!liste.length && !charge && <T c={C.gris} style={{ paddingVertical: 14, textAlign: 'center' }}>{q ? 'Personne à ce nom.' : 'Pas encore de client.'}</T>}
      </Bloc>
      {neuf && <FicheClient ouvert fermer={() => setNeuf(false)} fini={id => router.push(`/client/${id}`)} />}
    </Page>
  );
}

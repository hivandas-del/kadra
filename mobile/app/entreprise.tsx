// Mon entreprise : ce qui s'imprime sur les devis et factures (logo, coordonnées, SIRET, IBAN…), en carte d'identité :
// on touche une ligne pour la changer. Puis le compte (abonnement, déconnexion).
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { api, deconnexion } from '../src/api';
import { C, Ic, T } from '../src/theme';
import { Bloc, Initiale, Page, Rang, Saisie, Tiroir } from '../src/ui';
import { legal, useApi } from '../src/useApi';

const CHAMPS: [string, string, any?][] = [
  ['nom', 'Nom de l’entreprise'], ['adresse', 'Adresse', { multiline: true }], ['tel', 'Téléphone', { keyboardType: 'phone-pad' }],
  ['email', 'E-mail', { keyboardType: 'email-address', autoCapitalize: 'none' }], ['site', 'Site internet', { autoCapitalize: 'none' }],
  ['siret', 'SIRET', { keyboardType: 'number-pad' }], ['tva_intra', 'N° de TVA'], ['rcs', 'RCS'],
  ['iban', 'IBAN', { autoCapitalize: 'characters' }], ['bic', 'BIC', { autoCapitalize: 'characters' }],
  ['assurance', 'Assurance décennale', { multiline: true }], ['mediateur', 'Médiateur de la consommation', { multiline: true }],
];
const GROUPES: [string, string[]][] = [['Coordonnées', ['nom', 'adresse', 'tel', 'email', 'site']], ['Légal', ['siret', 'tva_intra', 'rcs', 'assurance', 'mediateur']], ['Paiement', ['iban', 'bic']]];

export default function Entreprise() {
  const { data: s, relire, charge } = useApi<any>('settings');
  const me = useApi<any>('me');
  const [champ, setChamp] = useState<string | null>(null);
  const [val, setVal] = useState('');
  const [occupe, setOccupe] = useState(false);
  const garder = async (corps: any) => {
    setOccupe(true);
    try { await api('settings', corps, 'PUT'); setChamp(null); relire(); } catch (e: any) { Alert.alert('Pas enregistré', e.message); } finally { setOccupe(false); }
  };
  const logo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, base64: true, allowsEditing: true });
    if (!r.canceled && r.assets[0]?.base64) garder({ logo: `data:image/jpeg;base64,${r.assets[0].base64}` });
  };
  const def = CHAMPS.find(c => c[0] === champ);
  const abo = me.data?.abo;
  return (
    <Page titre="Mon entreprise" charge={charge} relire={relire}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4 }}>
        <Pressable onPress={logo} accessibilityLabel={s?.logo ? 'Changer le logo' : 'Ajouter un logo'}>
          {s?.logo ? <Image source={{ uri: s.logo }} style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: '#fff' }} resizeMode="contain" /> : <Initiale nom={s?.nom} taille={64} plein />}
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <T x s={22} lignes={2} style={{ letterSpacing: -0.5 }}>{s?.nom}</T>
          <T s={13} c={C.gris} lignes={1}>{me.data?.user?.nom} · {me.data?.user?.email}</T>
          <Pressable onPress={logo} hitSlop={8}><T s={13} g>{s?.logo ? 'Changer le logo' : 'Ajouter un logo'}</T></Pressable>
        </View>
      </View>
      {s && GROUPES.map(([t, ks]) => (
        <Bloc key={t} titre={t}>
          {ks.map((k, i) => {
            const [, l] = CHAMPS.find(c => c[0] === k)!;
            return <Rang key={k} premier={i === 0} t={l} s={String(s[k] || 'À remplir').replace(/\n/g, ', ')} entier onPress={() => { setVal(s[k] || ''); setChamp(k); }} />;
          })}
        </Bloc>
      ))}
      <Bloc titre="Compte">
        <Rang premier ic="workspace_premium" t="Mon abonnement" s={abo ? (abo.statut === 'actif' ? `Formule ${abo.nom}` : abo.essai_fin ? `Essai gratuit jusqu’au ${abo.essai_fin.split('-').reverse().join('/')}` : '') : undefined} onPress={() => router.push('/abonnement')} />
        <Rang ic="policy" t="Confidentialité" onPress={() => legal('donnees')} />
        <Rang ic="gavel" t="Conditions et mentions légales" onPress={() => legal('cgu')} />
        <Pressable onPress={() => Alert.alert('Se déconnecter ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Se déconnecter', style: 'destructive', onPress: async () => { await deconnexion(); router.replace('/login'); } }])}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.trait }}>
          <Ic n="logout" s={20} c={C.rouge} /><T g c={C.rouge}>Se déconnecter</T>
        </Pressable>
      </Bloc>
      {def && (
        <Tiroir ouvert fermer={() => setChamp(null)} titre={def[1]} ok={() => garder({ [def[0]]: val.trim() })} charge={occupe}>
          <Saisie l={def[1]} v={val} set={setVal} autoFocus {...(def[2] || {})} />
        </Tiroir>
      )}
    </Page>
  );
}

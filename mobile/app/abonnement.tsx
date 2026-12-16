// Mon abonnement : où on en est (essai, formule, devis dictés ce mois-ci), les 3 formules, paiement par Stripe dans le navigateur.
import { useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { api } from '../src/api';
import { Bouton, C, Ic, T } from '../src/theme';
import { Page } from '../src/ui';
import { useApi } from '../src/useApi';

export default function Abonnement() {
  const a = useApi<any>('abonnement');
  const p = useApi<any>('plans');
  const [periode, setPeriode] = useState<'an' | 'mois'>('an');
  const [choix, setChoix] = useState('pro');
  const [occupe, setOccupe] = useState(false);
  const x = a.data || {}, plans: any[] = p.data?.plans || [];
  const actif = x.statut === 'actif';
  const payer = async (plan: string) => {
    setOccupe(true);
    try { const r = await api('abonnement', { plan, periode }); if (r.url) Linking.openURL(r.url); else { Alert.alert('Formule changée'); a.relire(); } }
    catch (e: any) { Alert.alert('Paiement pas encore possible', e.message); } finally { setOccupe(false); }
  };
  const gerer = async () => { try { const r = await api('abonnement/gerer', {}); Linking.openURL(r.url); } catch (e: any) { Alert.alert('', e.message); } };
  return (
    <Page titre="Mon abonnement" charge={a.charge} relire={a.relire}>
      <View style={{ backgroundColor: C.nuit, borderRadius: 16, padding: 18, gap: 4 }}>
        <T s={14} c="rgba(255,255,255,.65)">{actif ? 'Votre formule' : x.essai_fin ? 'Essai gratuit' : 'Abonnement'}</T>
        <T x s={28} c="#fff">{actif ? plans.find(q => q.id === x.plan)?.nom || x.plan : x.essai_fin ? `Jusqu’au ${x.essai_fin.split('-').reverse().join('/')}` : 'Aucune formule'}</T>
        {x.dictes_max ? <T s={14} c="#D6DEEF">{x.dictes} devis dictés sur {x.dictes_max} ce mois-ci</T> : null}
        {x.gerer && <Bouton titre="Carte, factures, résiliation" plein={false} onPress={gerer} style={{ marginTop: 10, borderColor: '#fff' }} />}
      </View>
      <View style={{ flexDirection: 'row', backgroundColor: C.carte, borderRadius: 999, padding: 4, alignSelf: 'center' }}>
        {(['mois', 'an'] as const).map(k => (
          <Pressable key={k} onPress={() => setPeriode(k)} style={{ borderRadius: 999, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: periode === k ? C.bleu : 'transparent' }}>
            <T g c={periode === k ? C.encre : C.texte}>{k === 'mois' ? 'Au mois' : 'À l’année  −20 %'}</T>
          </Pressable>
        ))}
      </View>
      {plans.map(q => {
        const sel = choix === q.id, prix = periode === 'an' ? q.annuel : q.prix;
        return (
          <Pressable key={q.id} onPress={() => setChoix(q.id)} style={{ backgroundColor: C.carte, borderRadius: 16, padding: 18, gap: 6, borderWidth: sel ? 2 : StyleSheet.hairlineWidth, borderColor: sel ? C.bleu : C.trait }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <T x s={20}>{q.nom}</T>
              <T><T x s={28}>{prix} €</T><T c={C.gris}> HT / mois</T></T>
            </View>
            <T s={14} c={C.gris}>{q.pour}</T>
            {sel && <View style={{ gap: 6, marginTop: 4 }}>
              {q.points.slice(0, 5).map((t: string) => <View key={t} style={{ flexDirection: 'row', gap: 8 }}><Ic n="check" s={16} c={C.vert} /><T s={14} style={{ flex: 1 }}>{t}</T></View>)}
              <Bouton titre={actif && x.plan === q.id ? 'Votre formule' : `Choisir ${q.nom}`} onPress={() => payer(q.id)} charge={occupe} style={{ marginTop: 8, opacity: actif && x.plan === q.id ? 0.4 : 1 }} />
            </View>}
          </Pressable>
        );
      })}
    </Page>
  );
}

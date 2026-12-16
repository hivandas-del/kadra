// Agenda comme celui du téléphone : la semaine en haut (flèches pour changer), la journée en heures dessous avec les rendez-vous
// posés à leur place, le trait rouge de l'heure qu'il est. Toucher une heure vide = nouveau rendez-vous à cette heure ; toucher un
// rendez-vous = sa fiche (itinéraire, appeler, supprimer). Les rendez-vous trouvés dans les e-mails attendent dans un encart replié.
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../src/api';
import { Bouton, C, Ic, T, feuille } from '../src/theme';
import { Action, Puces, Saisie, Tiroir, vibre } from '../src/ui';
import { useApi } from '../src/useApi';

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const plus = (j: string, n: number) => iso(new Date(new Date(j + 'T12:00').getTime() + n * 864e5));
const lundi = (j: string) => plus(j, -((new Date(j + 'T12:00').getDay() + 6) % 7));
const jourLong = (j: string) => new Date(j + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const hm = (d?: string) => (d?.includes('T') ? d.slice(11, 16) : '');
const hFr = (h: string) => h.replace(/^0/, '').replace(':00', ' h').replace(':', ' h ');
const minutes = (d: string) => +d.slice(11, 13) * 60 + +d.slice(14, 16);
const H = 60; // hauteur d'une heure en points
const LETTRES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const HEURES: [string, string][] = [['', 'Journée'], ...Array.from({ length: 14 }, (_, i) => String(i + 7).padStart(2, '0') + ':00').map(h => [h, hFr(h)] as [string, string])];
const DUREES: [string, string][] = [['30', '30 min'], ['60', '1 h'], ['120', '2 h'], ['240', 'Demi-journée']];

// Rendez-vous qui se chevauchent : côte à côte, chacun dans la 1re colonne libre.
function colonnes(l: any[]) {
  const fin: number[] = [];
  const pos = l.map(r => { let c = fin.findIndex(f => f <= r.a); if (c < 0) c = fin.length; fin[c] = r.b; return c; });
  return l.map((r, i) => ({ ...r, col: pos[i], nb: Math.max(...l.filter(x => x.a < r.b && x.b > r.a).map(x => pos[l.indexOf(x)])) + 1 }));
}

export default function Agenda() {
  const ins = useSafeAreaInsets();
  const { data, relire } = useApi<any[]>('rdv');
  const clients = useApi<any[]>('clients');
  const auj = iso(new Date());
  const [jour, setJour] = useState(auj);
  const [neuf, setNeuf] = useState<any>(null);
  const [vu, setVu] = useState<any>(null);
  const [mails, setMails] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [maintenant, setMaintenant] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setMaintenant(new Date()), 60e3); return () => clearInterval(t); }, []);
  const defile = useRef<any>(null);

  const tous = (data || []).filter(r => r.statut !== 'propose');
  const proposes = (data || []).filter(r => r.statut === 'propose' && r.debut.slice(0, 10) >= auj).sort((a, b) => a.debut.localeCompare(b.debut));
  const duJour = tous.filter(r => r.debut.slice(0, 10) === jour);
  const journee = duJour.filter(r => !r.debut.includes('T'));
  const places = colonnes(duJour.filter(r => r.debut.includes('T')).map(r => {
    const a = minutes(r.debut), f = r.fin?.includes('T') && r.fin.slice(0, 10) === jour ? minutes(r.fin) : a + 60;
    return { ...r, a, b: Math.max(f, a + 30) };
  }).sort((x, y) => x.a - y.a));
  const h0 = Math.min(7, ...places.map(r => Math.floor(r.a / 60))), h1 = Math.min(24, Math.max(21, ...places.map(r => Math.ceil(r.b / 60)), jour === auj ? Math.floor((maintenant.getHours() * 60 + maintenant.getMinutes()) / 60) + 1 : 0));
  const semaine = Array.from({ length: 7 }, (_, i) => plus(lundi(jour), i));
  const nb = (j: string) => tous.filter(r => r.debut.slice(0, 10) === j).length;
  const mois = new Date(semaine[3] + 'T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const estAuj = jour === auj, mn = maintenant.getHours() * 60 + maintenant.getMinutes();

  // À l'ouverture d'un jour : la journée défile jusqu'au 1er rendez-vous, ou l'heure qu'il est.
  useEffect(() => {
    const cible = places[0]?.a ?? (estAuj ? mn : 8 * 60);
    setTimeout(() => defile.current?.scrollTo({ y: Math.max(0, (cible / 60 - h0) * H - 40), animated: false }), 0);
  }, [jour, !!data]);

  const faire = async (f: () => Promise<any>) => { setOccupe(true); try { await f(); relire(); return true; } catch (e: any) { Alert.alert('Impossible', e.message); } finally { setOccupe(false); } };
  const enregistrer = async () => {
    if (!neuf.titre?.trim()) return Alert.alert('', 'Dites ce que c’est : « Visite cuisine », « Pose carrelage »…');
    const debut = neuf.h ? `${neuf.jour}T${neuf.h}` : neuf.jour;
    const fin = neuf.h ? (() => { const m = minutes(debut) + +neuf.duree; return m < 24 * 60 ? `${neuf.jour}T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` : null; })() : null;
    if (await faire(() => api('rdv', { titre: neuf.titre.trim(), debut, fin, lieu: neuf.lieu || '', client_id: neuf.client_id || null, statut: 'confirme' }))) { setJour(neuf.jour); setNeuf(null); }
  };
  const nouveau = (h = '09:00') => { vibre(); setNeuf({ jour, h, duree: '60' }); };
  const maps = (a: string) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`);

  return (
    <View style={{ flex: 1, backgroundColor: C.carte }}>
      <Stack.Screen options={{
        title: mois[0].toUpperCase() + mois.slice(1), headerStyle: { backgroundColor: C.carte },
        headerRight: () => <Pressable onPress={() => nouveau()} hitSlop={12} accessibilityLabel="Nouveau rendez-vous"><Ic n="add" s={26} /></Pressable>,
      }} />

      {/* La semaine */}
      <View style={st.semaine}>
        <Pressable onPress={() => setJour(plus(jour, -7))} hitSlop={8} style={st.fleche} accessibilityLabel="Semaine d’avant"><Ic n="arrow_back" s={18} c={C.gris} /></Pressable>
        {semaine.map((j, i) => {
          const choisi = j === jour, cAuj = j === auj;
          return (
            <Pressable key={j} onPress={() => { vibre(); setJour(j); }} style={st.jour} accessibilityLabel={jourLong(j)}>
              <T s={12} g c={C.gris}>{LETTRES[i]}</T>
              <View style={[st.num, choisi && { backgroundColor: cAuj ? C.rouge : C.bleu }]}>
                <T g s={17} c={choisi ? (cAuj ? '#fff' : C.encre) : cAuj ? C.rouge : C.texte}>{+j.slice(8)}</T>
              </View>
              <View style={[st.marque, { backgroundColor: nb(j) && !choisi ? C.gris : 'transparent' }]} />
            </Pressable>
          );
        })}
        <Pressable onPress={() => setJour(plus(jour, 7))} hitSlop={8} style={st.fleche} accessibilityLabel="Semaine d’après"><Ic n="chevron_right" s={18} c={C.gris} /></Pressable>
      </View>
      <View style={st.titreJour}>
        <T g s={15}>{jourLong(jour).replace(/^./, c => c.toUpperCase())}</T>
        {!estAuj && <Pressable onPress={() => setJour(auj)} hitSlop={10}><T g s={14} c={C.rouge}>Aujourd’hui</T></Pressable>}
      </View>

      {/* Trouvés dans les e-mails : replié en une ligne */}
      {proposes.length > 0 && (
        <View style={st.encart}>
          <Pressable onPress={() => setMails(!mails)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ic n="mail" s={18} c={C.orange} />
            <T g s={14} style={{ flex: 1 }}>{proposes.length} rendez-vous trouvé{proposes.length > 1 ? 's' : ''} dans vos e-mails</T>
            <T g s={14} c={C.gris}>{mails ? 'Fermer' : 'Voir'}</T>
          </Pressable>
          {mails && proposes.map(r => (
            <View key={r.id} style={{ gap: 6, paddingTop: 12, marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.trait }}>
              <T g>{r.titre}</T>
              <T s={13} c={C.gris}>{jourLong(r.debut.slice(0, 10))}{hm(r.debut) ? `, ${hFr(hm(r.debut))}` : ''}{r.client_nom ? ` · ${r.client_nom}` : ''}</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Bouton titre="Mettre à l’agenda" onPress={() => faire(() => api(`rdv/${r.id}`, { statut: 'confirme' }, 'PUT'))} charge={occupe} style={{ paddingVertical: 10, flex: 1 }} />
                <Bouton titre="Ignorer" plein={false} onPress={() => faire(() => api(`rdv/${r.id}`, undefined, 'DELETE'))} style={{ paddingVertical: 10 }} />
              </View>
            </View>
          ))}
        </View>
      )}

      {journee.length > 0 && (
        <View style={st.journee}>
          <T s={12} c={C.gris} style={{ width: 44 }}>Journée</T>
          <View style={{ flex: 1, gap: 4 }}>
            {journee.map(r => <Pressable key={r.id} onPress={() => setVu(r)} style={st.bandeJour}><T g s={13} lignes={1}>{r.titre}</T></Pressable>)}
          </View>
        </View>
      )}

      {/* La journée en heures */}
      <ScrollView ref={defile} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: ins.bottom + 24 }}>
        <View style={{ height: (h1 - h0) * H + 12, marginTop: 8 }}>
          {Array.from({ length: h1 - h0 }, (_, i) => (
            <Pressable key={i} onPress={() => nouveau(`${String(h0 + i).padStart(2, '0')}:00`)} style={[st.heure, { top: i * H }]} accessibilityLabel={`Rendez-vous à ${h0 + i} h`}>
              <T s={11} c={C.gris} style={st.etiquette}>{h0 + i} h</T>
              <View style={st.ligne} />
            </Pressable>
          ))}
          <View pointerEvents="box-none" style={st.colonne}>
          {places.map(r => (
            <Pressable key={r.id} onPress={() => { vibre(); setVu(r); }}
              style={({ pressed }) => [st.rdv, {
                top: (r.a / 60 - h0) * H + 1, height: ((r.b - r.a) / 60) * H - 2,
                left: `${(r.col / r.nb) * 100}%` as any, width: `${100 / r.nb}%` as any,
              }, pressed && { opacity: 0.7 }]}>
              <View style={st.rdvIn}>
                <T g s={13} lignes={r.b - r.a > 45 ? 2 : 1}>{r.titre}</T>
                {r.b - r.a > 45 && <T s={12} c={C.gris} lignes={1}>{hFr(hm(r.debut))}{r.client_nom ? ` · ${r.client_nom}` : r.lieu ? ` · ${r.lieu.replace(/\n/g, ', ')}` : ''}</T>}
              </View>
            </Pressable>
          ))}
          </View>
          {estAuj && mn / 60 >= h0 && mn / 60 <= h1 && (
            <View pointerEvents="none" style={[st.maintenant, { top: (mn / 60 - h0) * H }]}>
              <View style={st.pointRouge} /><View style={{ flex: 1, height: 1.5, backgroundColor: C.rouge }} />
            </View>
          )}
        </View>
      </ScrollView>

      {/* Fiche d'un rendez-vous */}
      {vu && (
        <Tiroir ouvert fermer={() => setVu(null)} titre={vu.titre} okT={vu.lieu ? 'Itinéraire' : 'Fermer'} ok={() => (vu.lieu ? maps(vu.lieu) : setVu(null))}
          suppr={() => Alert.alert('Supprimer ce rendez-vous ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: async () => { if (await faire(() => api(`rdv/${vu.id}`, undefined, 'DELETE'))) setVu(null); } }])}>
          <T s={16}>{jourLong(vu.debut.slice(0, 10)).replace(/^./, c => c.toUpperCase())}{hm(vu.debut) ? `, ${hFr(hm(vu.debut))}` : ', toute la journée'}{hm(vu.fin) ? ` – ${hFr(hm(vu.fin))}` : ''}</T>
          {!!vu.lieu && <T c={C.gris}>{vu.lieu.replace(/\n/g, ', ')}</T>}
          {!!vu.notes && <T c={C.gris}>{vu.notes}</T>}
          {(vu.client_id || vu.client_tel) && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Action ic="call" t="Appeler" off={!vu.client_tel} onPress={() => Linking.openURL(`tel:${String(vu.client_tel).replace(/\s/g, '')}`)} />
              <Action ic="person" t={vu.client_nom || 'Client'} off={!vu.client_id} onPress={() => { setVu(null); router.push(`/client/${vu.client_id}`); }} />
            </View>
          )}
        </Tiroir>
      )}

      {neuf && (
        <Tiroir ouvert fermer={() => setNeuf(null)} titre="Nouveau rendez-vous" ok={enregistrer} charge={occupe}>
          <Saisie l="Quoi" v={neuf.titre || ''} set={(t: string) => setNeuf({ ...neuf, titre: t })} autoFocus />
          <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>Quel jour</T>
          <Puces choix={Array.from({ length: 21 }, (_, i) => plus(auj, i)).map(j => [j, j === auj ? 'Aujourd’hui' : j === plus(auj, 1) ? 'Demain' : new Date(j + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })] as [string, string])}
            v={neuf.jour} set={j => setNeuf({ ...neuf, jour: j })} />
          <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>À quelle heure</T>
          <Puces choix={HEURES} v={neuf.h} set={h => setNeuf({ ...neuf, h })} />
          {!!neuf.h && <>
            <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>Combien de temps</T>
            <Puces choix={DUREES} v={neuf.duree} set={d => setNeuf({ ...neuf, duree: d })} />
          </>}
          <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>Client</T>
          <Puces choix={[['', 'Aucun'], ...(clients.data || []).map(c => [String(c.id), c.nom] as [string, string])]} v={String(neuf.client_id || '')}
            set={k => { const c = (clients.data || []).find(x => String(x.id) === k); setNeuf({ ...neuf, client_id: k ? +k : null, lieu: neuf.lieu || (c?.adresse || '').replace(/\n/g, ', ') }); }} />
          <Saisie l="Adresse" v={neuf.lieu || ''} set={(t: string) => setNeuf({ ...neuf, lieu: t })} />
        </Tiroir>
      )}
    </View>
  );
}

const st = feuille(() => StyleSheet.create({
  semaine: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, paddingBottom: 6 },
  fleche: { width: 28, alignItems: 'center' },
  jour: { flex: 1, alignItems: 'center', gap: 4 },
  num: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  marque: { width: 4, height: 4, borderRadius: 2 },
  titreJour: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.trait },
  encart: { margin: 12, marginBottom: 0, padding: 12, borderRadius: 12, backgroundColor: C.jaune },
  journee: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.trait },
  bandeJour: { backgroundColor: C.clair, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 },
  heure: { position: 'absolute', left: 0, right: 0, height: H, flexDirection: 'row' },
  etiquette: { width: 52, textAlign: 'right', paddingRight: 8, marginTop: -7 },
  ligne: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: C.trait, marginRight: 12 },
  colonne: { position: 'absolute', left: 52, right: 12, top: 0, bottom: 0 },
  rdv: { position: 'absolute', paddingRight: 2 },
  rdvIn: { flex: 1, backgroundColor: C.clair, borderLeftWidth: 3, borderLeftColor: C.texte, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, overflow: 'hidden' },
  maintenant: { position: 'absolute', left: 46, right: 12, flexDirection: 'row', alignItems: 'center' },
  pointRouge: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.rouge, marginLeft: -4 },
}));

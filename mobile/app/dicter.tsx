// Micro du milieu = assistant à tout faire : l'artisan dit ce qu'il veut (devis, e-mail, rendez-vous, paiement, retrouver un document…),
// Kadra comprend (POST /api/ai/commande, comme « Parler à Kadra » du site) et prépare : on ne valide que ce qui envoie ou enregistre.
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, euros } from '../src/api';
import { useMicro } from '../src/micro';
import { ouvrir } from '../src/commande';
import { C, F, Ic, Icone, T, feuille } from '../src/theme';
import { useApi } from '../src/useApi';

const EXEMPLES: [Icone, string][] = [
  ['description', 'Fais un devis pour Mme Lambert : peinture du salon, 30 m² à 25 €'],
  ['mail', 'Envoie un mail à Sophie, dis-lui que je passe demain à 9 h'],
  ['event', 'Rendez-vous jeudi 10 h chez M. Roche'],
  ['search', 'Montre-moi le dernier devis de Mme Lambert'],
];
const jourFr = (d: string) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Assistant() {
  const ins = useSafeAreaInsets();
  const me = useApi<any>('me');
  const langue = me.data?.user?.langue || 'fr-FR';
  const micro = useMicro(langue);
  const [fil, setFil] = useState<any[]>([]); // échanges précédents (« oui, ouvre-le »)
  const recu = useLocalSearchParams<{ r?: string }>().r; // déjà compris par le micro de la barre : carte à confirmer
  const [r, setR] = useState<any>(() => (recu ? JSON.parse(recu) : null)); // ce que Kadra a compris
  const [occupe, setOccupe] = useState('');
  const [fait, setFait] = useState('');
  const [erreur, setErreur] = useState('');
  const [clavier, setClavier] = useState(false);
  const demarre = useRef(false);

  // Le micro s'ouvre tout seul : on vient ici pour parler.
  useEffect(() => { if (me.data && !demarre.current && !recu) { demarre.current = true; micro.ecouter(); } }, [me.data]);
  useEffect(() => () => micro.arreter(), []);
  // Micro arrêté avec une phrase : Kadra la comprend.
  const avant = useRef(false);
  useEffect(() => { if (avant.current && !micro.ecoute && micro.texte.trim()) comprendre(micro.texte); avant.current = micro.ecoute; }, [micro.ecoute]);

  const comprendre = async (texte: string) => {
    setOccupe('comprend'); setErreur(''); setR(null); setFait('');
    try {
      const x = await api('ai/commande', { texte, fil, langue });
      setFil(f => [...f, { dit: texte, kadra: x.action === 'reponse' ? x.reponse : `(action « ${x.action} » proposée)`, client_id: x.client_id, chantier_id: x.chantier_id, document_id: x.document_id }].slice(-6));
      micro.setTexte('');
      agir(x);
    } catch (e: any) { setErreur(e.message); }
    finally { setOccupe(''); }
  };
  // Ce qui ne fait que montrer part tout de suite ; le reste attend « Confirmer ».
  const agir = (x: any) => {
    if (ouvrir(x, true)) return;
    if (x.action === 'note') return enregistrer('note', () => api('notes', { texte: x.texte, client_id: x.client_id || null, chantier_id: x.chantier_id || null }), 'Note gardée');
    if (x.action === 'email' && !x.client_id) return setR({ action: 'reponse', reponse: 'À quel client ? Je ne l’ai pas trouvé dans vos clients.' });
    setR(x);
  };
  const enregistrer = async (quoi: string, f: () => Promise<any>, ok: string) => {
    setOccupe(quoi);
    try { await f(); setR(null); setFait(ok); } catch (e: any) { setErreur(e.message); } finally { setOccupe(''); }
  };
  const confirmer = () => {
    if (!r) return;
    if (r.action === 'rdv') {
      const debut = r.heure ? `${r.date}T${r.heure}` : r.date, fin = r.heure_fin ? `${r.date}T${r.heure_fin}` : null;
      return enregistrer('ok', () => api('rdv', { titre: r.titre || 'Rendez-vous', debut, fin, lieu: r.lieu || '', client_id: r.client_id || null, chantier_id: r.chantier_id || null, statut: 'confirme' }), 'Rendez-vous mis à l’agenda');
    }
    if (r.action === 'paiement') {
      const montant = r.montant || r.facture?.reste;
      return enregistrer('ok', () => api('payments', { document_id: r.document_id, montant, date: new Date().toISOString().slice(0, 10), mode: r.mode || 'Virement' }), `Paiement de ${euros(montant)} enregistré`);
    }
    if (r.action === 'client') return enregistrer('ok', () => api('clients', { nom: r.nom, email: r.email, tel: r.tel, adresse: r.adresse }), `${r.nom} ajouté à vos clients`);
  };

  // Halo du micro
  const pouls = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!micro.ecoute) { pouls.stopAnimation(); pouls.setValue(0); return; }
    Animated.loop(Animated.timing(pouls, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true })).start();
  }, [micro.ecoute]);

  const dit = micro.texte + (micro.enCours ? ` ${micro.enCours}` : '');
  const titreEtat = occupe === 'comprend' ? 'Kadra réfléchit…' : micro.ecoute ? 'Je vous écoute' : 'Que voulez-vous faire ?';
  return (
    <View style={{ flex: 1, backgroundColor: C.nuit, paddingTop: ins.top }}>
      <StatusBar style="light" />
      <View style={st.haut}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Fermer"><Ic n="close" s={26} c="#fff" /></Pressable>
        <Pressable onPress={() => { micro.arreter(); setClavier(!clavier); }} hitSlop={12} accessibilityLabel="Écrire au clavier"><Ic n="edit_note" s={26} c="#B9C4DD" /></Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 30, gap: 14 }} keyboardShouldPersistTaps="handled">
        <T x s={30} c="#fff">{titreEtat}</T>
        {!!dit && !clavier && <T s={22} c="#fff" style={{ lineHeight: 31, opacity: 0.92 }}>{dit}</T>}
        {clavier && (
          <View style={st.clavier}>
            <TextInput autoFocus multiline value={micro.texte} onChangeText={micro.setTexte} style={st.champ} />
            <Pressable onPress={() => micro.texte.trim() && comprendre(micro.texte)} style={st.go} accessibilityLabel="Envoyer"><Ic n="send" s={20} c="#14213D" /></Pressable>
          </View>
        )}
        {occupe === 'comprend' && <ActivityIndicator color="#fff" style={{ alignSelf: 'flex-start' }} />}
        {!!erreur && <T c="#FFB4B4">{erreur}</T>}
        {!!micro.erreur && <T c="#FFB4B4">{micro.erreur}</T>}

        {!dit && !r && !fait && !occupe && (
          <View style={{ gap: 10, marginTop: 6 }}>
            {EXEMPLES.map(([ic, t]) => (
              <Pressable key={t} onPress={() => { micro.arreter(); comprendre(t); }} style={({ pressed }) => [st.exemple, pressed && { opacity: 0.7 }]}>
                <Ic n={ic} s={18} c="rgba(255,255,255,.55)" /><T s={15} c="rgba(255,255,255,.85)" style={{ flex: 1 }}>« {t} »</T>
              </Pressable>
            ))}
          </View>
        )}

        {!!fait && (
          <View style={[st.carte, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <View style={[st.pastille, { backgroundColor: C.sombre ? '#1A2E22' : '#E3EFE6' }]}><Ic n="check" s={20} c={C.vert} /></View>
            <T g s={16} style={{ flex: 1 }}>{fait}</T>
          </View>
        )}

        {r && (
          <View style={st.carte}>
            {r.action === 'reponse' || r.action === 'modifier' ? (
              <>
                <T s={17} style={{ lineHeight: 25 }}>{r.reponse || 'Ouvrez d’abord le devis à modifier, puis dites ce qu’il faut changer.'}</T>
                {(r.document_id || r.client_id) ? (
                  <Pressable onPress={() => router.replace(r.document_id ? `/doc/${r.document_id}` : `/client/${r.client_id}`)} style={st.oui}><T g c={C.encre}>Ouvrir</T></Pressable>
                ) : null}
              </>
            ) : (
              <>
                <T s={13} g c={C.gris}>{r.action === 'rdv' ? 'NOUVEAU RENDEZ-VOUS' : r.action === 'paiement' ? 'PAIEMENT REÇU' : 'NOUVEAU CLIENT'}</T>
                {r.action === 'rdv' && <>
                  <T x s={20}>{r.titre || 'Rendez-vous'}</T>
                  <T s={16}>{r.date ? jourFr(r.date) : 'Jour à préciser'}{r.heure ? `, ${r.heure.replace(':', ' h ')}` : ''}{r.heure_fin ? ` – ${r.heure_fin.replace(':', ' h ')}` : ''}</T>
                  {!!r.lieu && <T s={15} c={C.gris}>{r.lieu}</T>}
                  {!r.date && <T s={14} c={C.orange}>Dites le jour : « jeudi », « demain »…</T>}
                </>}
                {r.action === 'paiement' && <>
                  <T x s={24}>{euros(r.montant || r.facture?.reste)}</T>
                  <T s={15}>{r.facture ? `${r.facture.client} · ${r.facture.numero}` : 'Facture non trouvée'} · {r.mode || 'Virement'}</T>
                  {r.autres > 0 && <T s={14} c={C.orange}>Ce client a {r.autres} autre{r.autres > 1 ? 's' : ''} facture{r.autres > 1 ? 's' : ''} à payer.</T>}
                </>}
                {r.action === 'client' && <>
                  <T x s={20}>{r.nom || 'Nom à préciser'}</T>
                  {[r.tel, r.email, r.adresse].filter(Boolean).map((v: string) => <T key={v} s={15} c={C.gris}>{v}</T>)}
                </>}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                  <Pressable onPress={() => setR(null)} style={st.non}><T g c={C.texte}>Annuler</T></Pressable>
                  <Pressable onPress={confirmer} disabled={!!occupe || (r.action === 'rdv' && !r.date) || (r.action === 'paiement' && !r.facture) || (r.action === 'client' && !r.nom)} style={[st.oui, { flex: 1, marginTop: 0 }]}>
                    {occupe === 'ok' ? <ActivityIndicator color={C.encre} /> : <T g c={C.encre}>Confirmer</T>}
                  </Pressable>
                </View>
              </>
            )}
          </View>
        )}
      </ScrollView>

      <View style={[st.bas, { paddingBottom: Math.max(ins.bottom, 18) }]}>
        <Animated.View style={[st.halo, { opacity: pouls.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }), transform: [{ scale: pouls.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }] }]} />
        <Pressable onPress={() => { setClavier(false); micro.basculer(); }} disabled={occupe === 'comprend'} style={[st.micro, micro.ecoute && { backgroundColor: C.carte }]} accessibilityLabel={micro.ecoute ? 'J’ai fini' : 'Parler'}>
          <Ic n={micro.ecoute ? 'stop' : 'mic'} s={34} c={micro.ecoute ? C.rouge : '#14213D'} />
        </Pressable>
        <T s={13} g c="rgba(255,255,255,.6)" style={{ marginTop: 10 }}>{micro.ecoute ? 'Touchez quand vous avez fini' : 'Touchez pour parler'}</T>
      </View>
    </View>
  );
}
const st = feuille(() => StyleSheet.create({
  haut: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  exemple: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: 'rgba(255,255,255,.07)', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14 },
  carte: { backgroundColor: C.carte, borderRadius: 16, padding: 20, gap: 6 },
  pastille: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  oui: { backgroundColor: C.bleu, borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 22 },
  non: { backgroundColor: C.champ, borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  clavier: { flexDirection: 'row', gap: 10, alignItems: 'flex-end', backgroundColor: 'rgba(255,255,255,.08)', borderRadius: 20, padding: 12 },
  champ: { flex: 1, fontFamily: F.r, fontSize: 18, color: '#fff', minHeight: 60, maxHeight: 180, textAlignVertical: 'top' },
  go: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F3F2EE', alignItems: 'center', justifyContent: 'center' },
  bas: { alignItems: 'center', paddingTop: 10 },
  micro: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#F3F2EE', alignItems: 'center', justifyContent: 'center' }, // blanc cassé sur bleu nuit, sans lueur
  halo: { position: 'absolute', top: 10, width: 88, height: 88, borderRadius: 44, backgroundColor: C.carte },
}));

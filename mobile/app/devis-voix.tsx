// Nouveau devis à la voix (aussi l action « devis » de l assistant) : la feuille vierge (mise en page de l'entreprise) se remplit pendant qu'on parle.
// Après 3 s sans nouvelle phrase, Kadra rédige un aperçu (rien n'est enregistré) ; « Créer le devis » le reprend tel quel.
import { fetch } from 'expo/fetch';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API, api, entete, page } from '../src/api';
import Feuille from '../src/Feuille';
import { useMicro } from '../src/micro';
import { Bouton, C, F, Ic, T, feuille } from '../src/theme';
import { useApi } from '../src/useApi';

export default function Dicter() {
  const { texte: depart } = useLocalSearchParams<{ texte?: string }>();
  const ins = useSafeAreaInsets();
  const me = useApi<any>('me');
  const [vierge, setVierge] = useState<string>();
  const [html, setHtml] = useState<string>();
  const [etat, setEtat] = useState<'' | 'ecrit' | 'pret'>('');
  const [erreur, setErreur] = useState('');
  const [cree, setCree] = useState(false);
  const [relire, setRelire] = useState(false);
  const minuteur = useRef<any>(null), enCours = useRef(false), attente = useRef<string | null>(null), dernier = useRef('');

  // Aperçu en direct (NDJSON : {html} à chaque étape puis le dernier) ; un seul à la fois, le dernier texte relance à la fin.
  const apercu = async (t: string) => {
    t = t.trim();
    if (!t || t === dernier.current) return;
    if (enCours.current) { attente.current = t; return; }
    enCours.current = true; dernier.current = t; setEtat('ecrit'); setErreur('');
    try {
      const r = await fetch(`${API}/api/ai/devis`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Kadra-App': '1', ...entete() }, body: JSON.stringify({ transcript: t, live: true, apercu: true }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `Erreur ${r.status}`);
      const lecteur = r.body!.getReader(), dec = new TextDecoder();
      let reste = '';
      for (;;) {
        const { done, value } = await lecteur.read();
        if (done) break;
        reste += dec.decode(value, { stream: true });
        const lignes = reste.split('\n'); reste = lignes.pop()!;
        for (const l of lignes) { if (!l.trim()) continue; const o = JSON.parse(l); if (o.html) setHtml(o.html); if (o.error) throw new Error(o.error); }
      }
      setEtat('pret');
    } catch (e: any) { setErreur(e.message); setEtat(''); dernier.current = ''; }
    finally {
      enCours.current = false;
      const a = attente.current; attente.current = null;
      if (a) apercu(a);
    }
  };
  const micro = useMicro(me.data?.user?.langue || 'fr-FR', t => { clearTimeout(minuteur.current); minuteur.current = setTimeout(() => apercu(t), 3000); });

  useEffect(() => { page('documents/vierge/html').then(setVierge, e => setErreur(e.message)); }, []);
  useEffect(() => { if (depart) { micro.setTexte(depart); apercu(depart); } }, [depart]);
  useEffect(() => { if (!micro.ecoute && micro.texte) { clearTimeout(minuteur.current); apercu(micro.texte); } }, [micro.ecoute]); // micro arrêté : aperçu tout de suite
  useEffect(() => () => { clearTimeout(minuteur.current); micro.arreter(); }, []);

  const creer = async () => {
    micro.arreter(); clearTimeout(minuteur.current);
    setCree(true); setErreur('');
    try { const r = await api<{ id: number }>('ai/devis', { transcript: micro.texte }); router.replace(`/doc/${r.id}`); }
    catch (e: any) { setErreur(e.message); setCree(false); }
  };
  const effacer = () => { micro.arreter(); micro.setTexte(''); setHtml(undefined); setEtat(''); dernier.current = ''; setErreur(''); };

  // Halo du micro pendant l'écoute
  const pouls = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!micro.ecoute) { pouls.stopAnimation(); pouls.setValue(0); return; }
    Animated.loop(Animated.timing(pouls, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true })).start();
  }, [micro.ecoute]);

  const dit = micro.texte + (micro.enCours ? ` ${micro.enCours}` : '');
  const message = cree ? 'Création du devis…' : etat === 'ecrit' ? 'Kadra écrit le devis…' : etat === 'pret' ? (micro.ecoute ? 'Devis à jour. Continuez à parler…' : 'Devis à jour : créez-le ou continuez.') : micro.ecoute ? 'Je vous écoute : client, travaux, quantités, prix…' : 'Touchez le micro et décrivez les travaux';
  return (
    <View style={{ flex: 1, backgroundColor: C.fond, paddingTop: ins.top }}>
      <View style={st.haut}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Fermer"><Ic n="close" s={26} c={C.texte} /></Pressable>
        <T x s={19}>Nouveau devis</T>
        <Pressable onPress={effacer} hitSlop={12} disabled={!micro.texte}><T g c={micro.texte ? C.bleu : C.trait}>Effacer</T></Pressable>
      </View>
      <View style={st.etat}>
        <View style={[st.point, { backgroundColor: etat === 'ecrit' || cree ? C.orange : etat === 'pret' ? C.vert : micro.ecoute ? C.rouge : C.trait }]} />
        <T s={14} g c={C.gris} style={{ flex: 1 }}>{message}</T>
      </View>
      <Feuille html={html || vierge} suivre style={{ marginHorizontal: 10 }} />

      {!!dit && (
        <Pressable onPress={() => !micro.ecoute && setRelire(true)} style={st.dit}>
          <T s={12} g c={C.gris}>CE QUE VOUS AVEZ DIT {micro.ecoute ? '' : '· toucher pour corriger'}</T>
          <T s={15} lignes={3} style={{ marginTop: 2 }}>{dit.length > 220 ? '…' + dit.slice(-220) : dit}</T>
        </Pressable>
      )}
      {!!erreur && <T c={C.rouge} style={{ marginHorizontal: 16, marginTop: 6 }}>{erreur}</T>}
      {!!micro.erreur && <T c={C.rouge} style={{ marginHorizontal: 16, marginTop: 6 }}>{micro.erreur}</T>}

      <View style={[st.bas, { paddingBottom: Math.max(ins.bottom, 14) }]}>
        <View style={{ flex: 1 }} />
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[st.halo, { opacity: pouls.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: pouls.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }] }]} />
          <Pressable onPress={micro.basculer} style={[st.micro, micro.ecoute && { backgroundColor: C.rouge }]} accessibilityLabel={micro.ecoute ? 'Arrêter le micro' : 'Parler'}>
            <Ic n={micro.ecoute ? 'stop' : 'mic'} s={36} c={micro.ecoute ? '#fff' : C.encre} />
          </Pressable>
        </View>
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          {!!micro.texte.trim() && <Bouton titre="Créer" ic="check" onPress={creer} charge={cree} style={{ paddingHorizontal: 18 }} />}
        </View>
      </View>

      <Modal visible={relire} transparent animationType="slide" onRequestClose={() => setRelire(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <Pressable style={st.fondModal} onPress={() => setRelire(false)}>
            <Pressable style={[st.tiroir, { paddingBottom: ins.bottom + 16 }]}>
              <T x s={20}>Ce que vous avez dit</T>
              <TextInput multiline autoFocus value={micro.texte} onChangeText={micro.setTexte} style={st.champ} />
              <Bouton titre="Mettre le devis à jour" ic="auto_awesome" onPress={() => { setRelire(false); apercu(micro.texte); }} />
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
const st = feuille(() => StyleSheet.create({
  haut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 10 },
  etat: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingBottom: 10 },
  point: { width: 9, height: 9, borderRadius: 5 },
  dit: { marginHorizontal: 12, marginTop: 10, backgroundColor: C.carte, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: C.trait },
  bas: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 14 },
  micro: { width: 84, height: 84, borderRadius: 42, backgroundColor: C.bleu, alignItems: 'center', justifyContent: 'center', },
  halo: { position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: C.rouge },
  fondModal: { flex: 1, backgroundColor: 'rgba(10,12,16,.45)', justifyContent: 'flex-end' },
  tiroir: { backgroundColor: C.carte, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 12 },
  champ: { minHeight: 140, maxHeight: 300, backgroundColor: C.champ, borderRadius: 16, padding: 14, fontFamily: F.r, fontSize: 16, color: C.texte, textAlignVertical: 'top' },
}));

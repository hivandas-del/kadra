// Barre du bas : 4 rubriques autour du micro (l'assistant : devis, e-mail, rendez-vous, retrouver…). Barre collée au bas avec un trait fin,
// micro = gros rond à l'encre qui dépasse au milieu de la barre. Toucher = Kadra écoute sur place (lueur qui pulse + bulle de la phrase,
// pas de nouvelle page) ; retoucher = envoyé. Appui long puis glisser à gauche / à droite = changer de langue (users.langue / langue2),
// lâcher = écoute dans cette langue. Une carte à confirmer (rendez-vous, paiement, client) ouvre la page Parler.
import { Redirect, router, Tabs } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { ActivityIndicator, Animated, DeviceEventEmitter, Easing, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, entete } from '../../src/api';
import { ouvrir } from '../../src/commande';
import { useMicro } from '../../src/micro';
import { anime, vibre } from '../../src/ui';
import { useApi } from '../../src/useApi';

const CLE_LANGUE = 'kadra_langue_mic';
const code = (l: string) => l.slice(0, 2).toUpperCase();
import { C, Ic, Icone, T, feuille } from '../../src/theme';

const ONGLETS: Record<string, [string, Icone]> = { index: ['Accueil', 'home'], devis: ['Devis', 'description'], factures: ['Factures', 'euro'], plus: ['Plus', 'more_horiz'] };

function Onglet({ nom, actif, onPress, onLayout }: { nom: string; actif: boolean; onPress: () => void; onLayout: (e: any) => void }) {
  const [l, ic] = ONGLETS[nom];
  return (
    <Pressable onPress={onPress} onLayout={onLayout} style={st.onglet} accessibilityRole="tab" accessibilityState={{ selected: actif }} accessibilityLabel={l}>
      <View style={st.icone}>
        <Ic n={ic} s={23} c={actif ? C.texte : C.gris} />
      </View>
      <T s={11} g={actif} c={actif ? C.texte : C.gris}>{l}</T>
    </Pressable>
  );
}

function Barre({ state }: any) {
  const bas = useSafeAreaInsets().bottom;
  const aller = (r: any) => router.navigate(r.name === 'index' ? '/' : `/${r.name}` as any);
  // Pastille qui glisse jusqu'à l'onglet choisi (position de chaque onglet mesurée dans la barre)
  const [pos, setPos] = useState<Record<number, { x: number; w: number }>>({});
  const onglets = state.routes.map((r: any, i: number) => <Onglet key={r.key} nom={r.name} actif={state.index === i} onPress={() => aller(r)}
    onLayout={e => { const { x, width: w } = e.nativeEvent.layout; setPos(p => p[i]?.x === x && p[i]?.w === w ? p : { ...p, [i]: { x, w } }); }} />);
  const ici = pos[state.index];
  const px = useRef(new Animated.Value(0)).current;
  const pose = useRef(false);
  useEffect(() => {
    if (!ici) return;
    if (!pose.current || !anime()) { px.setValue(ici.x); pose.current = true; return; }
    Animated.spring(px, { toValue: ici.x, useNativeDriver: true, friction: 8, tension: 80 }).start();
  }, [state.index, ici?.x]);
  const moiApi = useApi<any>('me'), moi = moiApi.data?.user;
  useEffect(() => { const e = DeviceEventEmitter.addListener('kadra:me', moiApi.relire); return () => e.remove(); }, [moiApi.relire]); // 2e langue changée dans Plus
  const langues = [...new Set([moi?.langue || 'fr-FR', moi?.langue2].filter(Boolean))] as string[];
  const [choix, setChoix] = useState(() => { try { return SecureStore.getItem(CLE_LANGUE); } catch { return null; } });
  const langue = choix && langues.includes(choix) ? choix : langues[0];
  const micro = useMicro(langue);
  const relance = useRef<string | null>(null); // langue changée pendant l'écoute : on rouvre le micro au lieu d'envoyer
  const fil = useRef<any[]>([]); // échanges précédents (« oui, ouvre-le »)
  const [bulle, setBulle] = useState<{ t: string; ouvrir?: string } | null>(null);
  const [reflechit, setReflechit] = useState(false);

  // Micro arrêté avec une phrase : Kadra la comprend.
  const avant = useRef(false);
  useEffect(() => {
    if (avant.current && !micro.ecoute) {
      const l = relance.current; relance.current = null;
      if (l) micro.ecouter(l); else if (micro.texte.trim()) comprendre(micro.texte);
    }
    avant.current = micro.ecoute;
  }, [micro.ecoute]);
  const comprendre = async (texte: string) => {
    setReflechit(true); micro.setTexte('');
    try {
      const x = await api('ai/commande', { texte, fil: fil.current, langue });
      fil.current = [...fil.current, { dit: texte, kadra: x.action === 'reponse' ? x.reponse : `(action « ${x.action} » proposée)`, client_id: x.client_id, chantier_id: x.chantier_id, document_id: x.document_id }].slice(-6);
      if (ouvrir(x)) return setBulle(null);
      if (x.action === 'note') { await api('notes', { texte: x.texte, client_id: x.client_id || null, chantier_id: x.chantier_id || null }); return setBulle({ t: 'Note gardée' }); }
      if (x.action === 'reponse') return setBulle({ t: x.reponse, ouvrir: x.document_id ? `/doc/${x.document_id}` : x.client_id ? `/client/${x.client_id}` : undefined });
      if (x.action === 'email') return setBulle({ t: 'À quel client ? Je ne l’ai pas trouvé dans vos clients.' });
      setBulle(null); router.push({ pathname: '/dicter', params: { r: JSON.stringify(x) } });
    } catch (e: any) { setBulle({ t: e.message }); }
    finally { setReflechit(false); }
  };

  // Lueur qui pulse tant que le micro écoute
  const pouls = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!micro.ecoute) { pouls.stopAnimation(); pouls.setValue(0); return; }
    Animated.loop(Animated.timing(pouls, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: true })).start();
  }, [micro.ecoute]);
  const lueur = (de: number) => ({ opacity: pouls.interpolate({ inputRange: [0, 1], outputRange: [de, 0] }), transform: [{ scale: pouls.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }] });

  // Toucher = écouter / envoyer ; appui long = choix de la langue, le doigt glisse de l'une à l'autre (70 px par langue).
  const [appui, setAppui] = useState(false);
  const [vise, setVise] = useState<number | null>(null);
  const vif = useRef<any>({}); vif.current = { langues, langue, micro, reflechit };
  const g = useRef<any>({}).current;
  const fin = (ok: boolean) => {
    clearTimeout(g.t); setAppui(false); setVise(null);
    const v = vif.current;
    if (!ok) return;
    if (!g.long) { setBulle(null); return v.micro.basculer(); }
    const l = v.langues[g.idx];
    setChoix(l); try { SecureStore.setItem(CLE_LANGUE, l); } catch {}
    if (!v.micro.ecoute) { setBulle(null); v.micro.ecouter(l); }
    else if (l !== v.langue) { relance.current = l; v.micro.arreter(); }
  };
  const geste = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => !vif.current.reflechit,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      const v = vif.current;
      setAppui(true); g.long = false; g.dep = g.idx = Math.max(0, v.langues.indexOf(v.langue));
      g.t = setTimeout(() => { g.long = true; vibre(); setVise(g.dep); }, 350);
    },
    onPanResponderMove: (_, s) => {
      if (!g.long) return;
      const i = Math.min(vif.current.langues.length - 1, Math.max(0, g.dep + Math.round(s.dx / 70)));
      if (i !== g.idx) { g.idx = i; vibre(); setVise(i); }
    },
    onPanResponderRelease: () => fin(true),
    onPanResponderTerminate: () => fin(false),
  })).current;

  const dit = (micro.texte + (micro.enCours ? ` ${micro.enCours}` : '')).trim();
  const texteBulle = reflechit || vise !== null ? '' : micro.ecoute ? dit || 'Je vous écoute…' : micro.erreur || bulle?.t;
  return (
    <View style={{ backgroundColor: C.fond }}>
      {!!texteBulle && ( // dans la barre et pas par-dessus l'écran : sur Android, ce qui dépasse d'une vue ne reçoit pas les touchers
        <View style={st.bulle}>
          <View style={st.bulleIn}>
            <T s={16} style={{ flex: 1, lineHeight: 22 }} lignes={6}>{texteBulle}</T>
            {!micro.ecoute && <>
              {!!bulle?.ouvrir && <Pressable onPress={() => { router.push(bulle.ouvrir as any); setBulle(null); }} hitSlop={8}><T g c={C.texte}>Ouvrir</T></Pressable>}
              <Pressable onPress={() => setBulle(null)} hitSlop={10} accessibilityLabel="Fermer"><Ic n="close" s={20} c={C.gris} /></Pressable>
            </>}
          </View>
        </View>
      )}
      <View style={[st.carte, { marginBottom: Math.max(bas, 8) + 4 }]}>
      <View style={st.barre}>
        {ici && <Animated.View pointerEvents="none" style={[st.pastille, { width: ici.w - 8, transform: [{ translateX: Animated.add(px, 4) }] }]} />}
        {onglets.slice(0, 2)}
        <View {...geste.panHandlers} style={st.milieu} accessible accessibilityRole="button" accessibilityLabel={micro.ecoute ? 'J’ai fini' : 'Parler à Kadra'} accessibilityHint="Appui long puis glisser : changer de langue">
          {vise !== null && (
            <View style={st.langues} pointerEvents="none">
              {langues.map((l, i) => <View key={l} style={[st.langue, i === vise && st.langueOn]}><T g s={15} c={i === vise ? C.encre : C.texte}>{code(l)}</T></View>)}
              {langues.length < 2 && <T s={12} c={C.gris} style={{ maxWidth: 150 }}>2e langue : Paramètres du site</T>}
            </View>
          )}
          <View style={st.rond}>
            {micro.ecoute && <><Animated.View style={[st.lueur, lueur(0.5)]} /><Animated.View style={[st.lueur, st.lueur2, lueur(0.35)]} /></>}
            <View style={[st.micro, appui && { transform: [{ scale: 0.94 }] }]}>
              {reflechit ? <ActivityIndicator color={C.encre} /> : <Ic n={micro.ecoute ? 'stop' : 'mic'} s={32} c={C.encre} />}
            </View>
          </View>
          <T s={11} g c={C.texte}>{micro.ecoute ? 'J’écoute' : 'Parler'}{langues.length > 1 ? ` · ${code(langue)}` : ''}</T>
        </View>
        {onglets.slice(2)}
      </View>
      </View>
    </View>
  );
}

export default function Onglets() {
  if (!entete().Authorization) return <Redirect href="/login" />;
  return (
    <Tabs tabBar={p => <Barre {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.fond } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="devis" />
      <Tabs.Screen name="factures" />
      <Tabs.Screen name="plus" />
    </Tabs>
  );
}
const st = feuille(() => StyleSheet.create({
  carte: { marginHorizontal: 12, backgroundColor: C.carte, borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait, elevation: 10, shadowColor: '#000', shadowOpacity: C.sombre ? 0.4 : 0.1, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  barre: { flexDirection: 'row', alignItems: 'center', height: 64 },
  pastille: { position: 'absolute', left: 0, top: 6, height: 52, borderRadius: 18, backgroundColor: C.clair },
  onglet: { flex: 1, alignItems: 'center', gap: 1 },
  icone: { height: 30, alignItems: 'center', justifyContent: 'center' },
  milieu: { flex: 1.2, alignItems: 'center', gap: 2, marginTop: -30 },
  langues: { position: 'absolute', bottom: '100%', marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.carte, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait, padding: 6, elevation: 6, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  langue: { minWidth: 54, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  langueOn: { backgroundColor: C.bleu },
  rond: { width: 70, height: 70, alignItems: 'center', justifyContent: 'center' },
  lueur: { position: 'absolute', width: 70, height: 70, borderRadius: 35, backgroundColor: C.bleu },
  lueur2: { width: 60, height: 60, borderRadius: 30 },
  bulle: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 44 },
  bulleIn: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.carte, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait, paddingHorizontal: 16, paddingVertical: 14, elevation: 6, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  micro: { width: 70, height: 70, borderRadius: 35, borderWidth: 5, borderColor: C.carte, backgroundColor: C.bleu, alignItems: 'center', justifyContent: 'center' },
}));

// Briques des écrans de gestion (clients, chantiers, agenda, dépenses, catalogue…) : rangée de liste, recherche, gros bouton, tiroir de formulaire.
import { Stack } from 'expo-router';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bouton, C, F, Ic, Icone, T, feuille } from './theme';

// Page avec titre dans l'en-tête, tirer pour relire.
export function Page({ titre, children, charge, relire, bas }: { titre: string; children: ReactNode; charge?: boolean; relire?: () => void; bas?: ReactNode }) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Stack.Screen options={{ title: titre }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: ins.bottom + (bas ? 100 : 24) }} keyboardShouldPersistTaps="handled"
        refreshControl={relire ? <RefreshControl refreshing={!!charge} onRefresh={relire} colors={[C.bleu]} tintColor={C.bleu} progressBackgroundColor={C.carte} /> : undefined}>
        {children}
      </ScrollView>
      {bas && <View style={[st.flottant, { bottom: ins.bottom + 16 }]}>{bas}</View>}
    </View>
  );
}
// « Réduire les animations » du téléphone : tout arrive d'un coup, rien ne bouge.
let calme = false;
AccessibilityInfo.isReduceMotionEnabled().then(v => { calme = v; });
AccessibilityInfo.addEventListener('reduceMotionChanged', v => { calme = v; });
export const anime = () => !calme;
// Petits détails : un bloc qui monte en fondu (n = rang, pour une cascade), un montant qui défile jusqu'à sa valeur, un petit « tic » sous le doigt.
// Ouverture de l'appli (app/_layout.tsx) : le logo reste tant que l'écran n'a pas ses données (ecranPret), puis s'efface ; les cascades (Monte) partent à ce moment-là.
let finir = () => {}, pret = () => {}, fin = Promise.resolve();
export const ouverture = {
  commencer() { fin = new Promise<void>(r => { finir = r; }); return new Promise<void>(r => { pret = r; }); },
  finir: () => finir(),
};
export const ecranPret = () => pret();
export function Monte({ n = 0, children }: { n?: number; children: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let vu = true;
    fin.then(() => vu && Animated.timing(v, { toValue: 1, duration: calme ? 0 : 380, delay: calme ? 0 : n * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start());
    return () => { vu = false; };
  }, []);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>{children}</Animated.View>;
}
export function useDefile(fin: number, ms = 700) {
  const [x, setX] = useState(0);
  useEffect(() => {
    if (calme) { setX(fin); return; }
    const t0 = Date.now(), de = x;
    const id = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / ms); setX(de + (fin - de) * (1 - (1 - k) ** 3)); if (k >= 1) clearInterval(id); }, 16);
    return () => clearInterval(id);
  }, [fin]);
  return x;
}
export const vibre = () => Vibration.vibrate(12);
// Initiale dans un rond (clients)
export const Initiale = ({ nom, taille = 42, plein }: { nom?: string; taille?: number; plein?: boolean }) => (
  <View style={{ width: taille, height: taille, borderRadius: taille / 2, backgroundColor: plein ? C.nuit : C.clair, alignItems: 'center', justifyContent: 'center' }}>
    <T x s={taille * 0.4} c={plein ? '#fff' : C.texte}>{(nom || '?').trim().replace(/^((M\.|Mme|Mlle|SARL|SCI|SAS|et)\s+)+/i, '')[0]?.toUpperCase()}</T>
  </View>
);
export function Rang({ ic, gauche, t, s, droite, onPress, premier, entier }: { ic?: Icone; gauche?: ReactNode; t: string; s?: string; droite?: ReactNode; onPress?: () => void; premier?: boolean; entier?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [st.rang, !premier && st.trait, pressed && { opacity: 0.6 }]}>
      {gauche || (ic && <View style={st.pastille}><Ic n={ic} s={20} c={C.gris} /></View>)}
      <View style={{ flex: 1 }}>
        <T g={!entier} lignes={entier ? undefined : 2}>{t}</T>
        {!!s && <T s={13} c={C.gris} lignes={entier ? undefined : 2}>{s}</T>}
      </View>
      {droite}
      {onPress && !droite && <Ic n="chevron_right" s={16} c={C.gris} />}
    </Pressable>
  );
}
export const Bloc = ({ children, titre, action }: { children: ReactNode; titre?: string; action?: ReactNode }) => (
  <View style={{ gap: 6 }}>
    {(titre || action) && <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginHorizontal: 4 }}><T g s={14} c={C.gris}>{titre}</T>{action}</View>}
    <View style={st.bloc}>{children}</View>
  </View>
);
export const Recherche = ({ v, set }: { v: string; set: (s: string) => void }) => (
  <View style={st.recherche}>
    <Ic n="search" s={18} c={C.gris} />
    <TextInput value={v} onChangeText={set} style={{ flex: 1, fontFamily: F.r, fontSize: 16, color: C.texte, paddingVertical: 12 }} autoCorrect={false} />
    {!!v && <Pressable onPress={() => set('')} hitSlop={10}><Ic n="close" s={16} c={C.gris} /></Pressable>}
  </View>
);
// Raccourci d'une fiche (Appeler, E-mail, Itinéraire) : case claire, icône à l'encre, légende dessous. Pas de rond de couleur.
export const Action = ({ ic, t, onPress, off }: { ic: Icone; t: string; onPress: () => void; off?: boolean }) => (
  <Pressable onPress={onPress} disabled={off} style={({ pressed }) => [st.action, { opacity: off ? 0.35 : pressed ? 0.6 : 1 }]}>
    <Ic n={ic} s={21} c={C.texte} />
    <T s={13} g>{t}</T>
  </Pressable>
);
export const Puces = ({ choix, v, set, pad = 0 }: { choix: [string, string][]; v: string; set: (s: string) => void; pad?: number }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: pad }}>
    {choix.map(([k, l]) => (
      <Pressable key={k} onPress={() => set(k)} style={[st.puce, v === k && { backgroundColor: C.bleu, borderColor: C.bleu }]}>
        <T s={14} g c={v === k ? C.encre : C.texte}>{l}</T>
      </Pressable>
    ))}
  </ScrollView>
);
// Choix en une barre (comme le sélecteur d'iPhone) : fond gris, le choix en case blanche.
export const Segments = ({ choix, v, set }: { choix: [string, string][]; v: string; set: (s: string) => void }) => (
  <View style={st.segments}>
    {choix.map(([k, l]) => (
      <Pressable key={k} onPress={() => { vibre(); set(k); }} style={[st.segment, v === k && st.segmentOn]} accessibilityState={{ selected: v === k }}>
        <T s={14} g={v === k} c={v === k ? C.texte : C.gris} lignes={1}>{l}</T>
      </Pressable>
    ))}
  </View>
);
// Champ sans texte grisé : l'étiquette au-dessus suffit.
export const Saisie = ({ l, v, set, ...p }: { l: string; v: string; set: (s: string) => void } & any) => (
  <View style={{ gap: 6 }}>
    <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>{l}</T>
    <TextInput value={v} onChangeText={set} {...p} style={[st.saisie, p.multiline && { minHeight: 80, textAlignVertical: 'top' }]} />
  </View>
);
// Formulaire qui monte du bas
export function Tiroir({ ouvert, fermer, titre, children, ok, okT = 'Enregistrer', charge, suppr }: { ouvert: boolean; fermer: () => void; titre: string; children: ReactNode; ok: () => void; okT?: string; charge?: boolean; suppr?: () => void }) {
  const bas = useSafeAreaInsets().bottom;
  return (
    <Modal visible={ouvert} transparent animationType="slide" onRequestClose={fermer}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={st.fond} onPress={fermer}>
          <Pressable style={[st.tiroir, { paddingBottom: bas + 16 }]}>
            <View style={st.poignee} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T x s={21}>{titre}</T>
              {suppr && <Pressable onPress={suppr} hitSlop={10} accessibilityLabel="Supprimer"><Ic n="delete" s={22} c={C.rouge} /></Pressable>}
            </View>
            <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
            <Bouton titre={okT} onPress={ok} charge={charge} />
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export const st = feuille(() => StyleSheet.create({
  rang: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 60 },
  trait: { borderTopWidth: 1, borderTopColor: C.trait },
  pastille: { width: 28, alignItems: 'center', justifyContent: 'center' }, // icônes grises sur une colonne : le bleu reste pour ce qu'on touche
  bloc: { backgroundColor: C.carte, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.carte, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait, paddingHorizontal: 14 },
  action: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 14, backgroundColor: C.carte, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait },
  puce: { borderRadius: 10, borderWidth: 1, borderColor: C.trait, backgroundColor: C.carte, paddingHorizontal: 14, paddingVertical: 9 },
  segments: { flexDirection: 'row', backgroundColor: C.sombre ? C.champ : '#E8E6E0', borderRadius: 10, padding: 3 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 8 },
  segmentOn: { backgroundColor: C.sombre ? C.trait : C.carte, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  saisie: { fontFamily: F.r, fontSize: 16, color: C.texte, backgroundColor: C.champ, borderRadius: 12, borderWidth: 1, borderColor: C.trait, paddingHorizontal: 14, paddingVertical: 12 },
  fond: { flex: 1, backgroundColor: 'rgba(10,12,16,.45)', justifyContent: 'flex-end' },
  tiroir: { backgroundColor: C.carte, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 14 },
  poignee: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.trait, marginTop: -8 },
  flottant: { position: 'absolute', left: 16, right: 16 },
}));

// Interrupteur clair / sombre : soleil à gauche, lune à droite, le rond glisse sur le côté choisi.
export function SoleilLune({ nuit, changer }: { nuit: boolean; changer: (n: boolean) => void }) {
  const v = useRef(new Animated.Value(nuit ? 1 : 0)).current;
  useEffect(() => { Animated.timing(v, { toValue: nuit ? 1 : 0, duration: anime() ? 220 : 0, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [nuit]);
  return (
    <Pressable onPress={() => changer(!nuit)} accessibilityRole="switch" accessibilityState={{ checked: nuit }} accessibilityLabel="Affichage sombre"
      style={{ width: 96, height: 44, borderRadius: 22, backgroundColor: nuit ? '#2C3550' : '#ECE6D6', padding: 4, justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 14 }}><Ic n="light_mode" s={18} c={nuit ? 'rgba(255,255,255,.35)' : '#B07A16'} /></View>
      <View style={{ position: 'absolute', right: 14 }}><Ic n="dark_mode" s={18} c={nuit ? '#E9E6DF' : 'rgba(20,33,61,.3)'} /></View>
      <Animated.View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: nuit ? '#E9E6DF' : '#FFFFFF', alignItems: 'center', justifyContent: 'center',
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 52] }) }] }}>
        <Ic n={nuit ? 'dark_mode' : 'light_mode'} s={18} c={nuit ? '#2C3550' : '#B07A16'} />
      </Animated.View>
    </Pressable>
  );
}

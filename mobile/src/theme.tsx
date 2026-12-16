// DA de l'appli (2026-12-16) : encre bleu nuit sur papier gris chaud, plus de bleu vif (#2F5BEA jugé stressant par Hivan).
// Une seule couleur d'action = l'encre (bleu nuit le jour, blanc cassé la nuit) ; le vert / rouge / orange gardés pour dire payé / en retard.
import { SymbolView } from 'expo-symbols';
import { ReactNode, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { ActivityIndicator, Appearance, Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

// Deux jeux de couleurs. `nuit` = surface foncée (cartes d'argent, puce choisie) qui porte du texte blanc ; `texte` = couleur du texte.
// `bleu` = couleur d'action (nom gardé pour ne pas tout renommer), `encre` = texte posé dessus ; `nuit` = surface bleu nuit qui porte du texte blanc.
const JOUR = { nuit: '#14213D', bleu: '#14213D', encre: '#FFFFFF', clair: '#ECEBE6', fond: '#F3F2EE', carte: '#FFFFFF', champ: '#F7F6F3', texte: '#171A21', gris: '#6E6F76', trait: '#E5E3DD', vert: '#2F7A4B', rouge: '#C2412D', orange: '#B86E12', jaune: '#FBF3E2', sombre: false };
const NUIT = { nuit: '#1E2A44', bleu: '#ECE9E2', encre: '#15171B', clair: '#2A2B30', fond: '#0F1013', carte: '#1A1B1F', champ: '#222328', trait: '#2C2D32', texte: '#EDEDEF', gris: '#9B9CA3', vert: '#5DBE84', rouge: '#F08A78', orange: '#E7A24A', jaune: '#33291A', sombre: true };
// Choix gardé sur le téléphone : 'clair' | 'sombre' | 'auto' (comme le téléphone). Lu au lancement, avant que les écrans figent leurs styles.
export const THEME_CLE = 'kadra_theme';
const choixTheme = () => { try { return SecureStore.getItem(THEME_CLE) || 'auto'; } catch { return 'auto'; } }; // 'auto' = jamais touché à l'interrupteur
const sombre = (c = choixTheme()) => c === 'sombre' || (c === 'auto' && Appearance.getColorScheme() === 'dark');
export const C = { ...(sombre() ? NUIT : JOUR) };
// Changer de couleurs tout de suite : C est repeint, chaque feuille de styles recalculée (feuille()), puis la racine redessine l'appli (theme.ecouter).
const repeints: (() => void)[] = [], ecouteurs = new Set<() => void>();
export function feuille<T extends object>(f: () => T): T { const o = f(); repeints.push(() => Object.assign(o, f())); return o; }
export const theme = {
  choix: choixTheme,
  appliquer(c: string) {
    SecureStore.setItem(THEME_CLE, c);
    if (C.sombre === sombre(c)) return;
    Object.assign(C, sombre(c) ? NUIT : JOUR); repeints.forEach(r => r()); ecouteurs.forEach(e => e());
  },
  ecouter(f: () => void) { ecouteurs.add(f); return () => { ecouteurs.delete(f); }; },
};
Appearance.addChangeListener(() => { if (choixTheme() === 'auto') theme.appliquer('auto'); }); // le téléphone passe en sombre le soir
export const F = { r: 'Manrope_500Medium', g: 'Manrope_700Bold', x: 'Manrope_800ExtraBold' };

// Icônes : SF Symbols sur iPhone, Material Symbols sur Android (expo-symbols).
const ICONES = {
  home: 'house.fill', mic: 'mic.fill', description: 'doc.text.fill', euro: 'eurosign.circle.fill', more_horiz: 'ellipsis', visibility: 'eye',
  visibility_off: 'eye.slash', edit_note: 'square.and.pencil', add: 'plus', send: 'paperplane.fill', close: 'xmark', mail: 'envelope.fill', event: 'calendar',
  chevron_right: 'chevron.right', delete: 'trash', share: 'square.and.arrow.up', sticky_note_2: 'note.text', groups: 'person.2.fill', construction: 'hammer.fill',
  calendar_month: 'calendar', settings: 'gearshape.fill', receipt_long: 'doc.plaintext', logout: 'rectangle.portrait.and.arrow.right', lock: 'lock.fill',
  arrow_back: 'chevron.left', check: 'checkmark', stop: 'stop.fill', policy: 'hand.raised.fill', gavel: 'building.columns', open_in_new: 'arrow.up.right.square',
  light_mode: 'sun.max.fill', dark_mode: 'moon.fill', translate: 'character.bubble',
  shopping_cart: 'cart.fill', bar_chart: 'chart.bar.fill', inventory_2: 'shippingbox.fill', person: 'person.fill', task_alt: 'checkmark.circle.fill', schedule: 'clock',
  warning: 'exclamationmark.triangle.fill', call: 'phone.fill', place: 'mappin.and.ellipse', auto_awesome: 'sparkles', picture_as_pdf: 'doc.richtext', attach_file: 'paperclip', search: 'magnifyingglass', photo_camera: 'camera.fill', business: 'building.2.fill', workspace_premium: 'star.fill', add_circle: 'plus.circle.fill', navigation: 'location.fill', remove: 'minus', open_in_full: 'arrow.up.left.and.arrow.down.right',
} as const;
export type Icone = keyof typeof ICONES;
export const Ic = ({ n, s = 22, c = C.texte }: { n: Icone; s?: number; c?: string }) => (
  <SymbolView name={{ ios: ICONES[n] as any, android: n as any }} size={s} tintColor={c} />
);

export const T = ({ children, s, g, x, c, style, lignes }: { children: ReactNode; s?: number; g?: boolean; x?: boolean; c?: string; style?: any; lignes?: number }) => (
  <Text numberOfLines={lignes} style={[{ fontFamily: x ? F.x : g ? F.g : F.r, fontSize: s || 15, color: c || C.texte }, style]}>{children}</Text>
);
export const Carte = ({ children, style }: { children: ReactNode; style?: any }) => <View style={[st.carte, style]}>{children}</View>;
export function Bouton({ titre, onPress, charge, plein = true, style, ic }: { titre: string; onPress: () => void; charge?: boolean; plein?: boolean; style?: any; ic?: Icone }) {
  return (
    <Pressable onPress={onPress} disabled={charge} style={({ pressed }) => [st.btn, !plein && st.btnVide, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }, style]}>
      {charge ? <ActivityIndicator color={plein ? C.encre : C.bleu} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {ic && <Ic n={ic} s={18} c={plein ? C.encre : C.bleu} />}
          <T g c={plein ? C.encre : C.bleu}>{titre}</T>
        </View>
      )}
    </Pressable>
  );
}
// Champ avec son étiquette au-dessus ; mot de passe : œil pour l'afficher.
export function Champ({ label, mdp, style, ...p }: TextInputProps & { label: string; mdp?: boolean }) {
  const [voir, setVoir] = useState(false);
  const [focus, setFocus] = useState(false);
  return (
    <View style={style}>
      <T s={13} g c={C.gris} style={{ marginBottom: 6, marginLeft: 4 }}>{label}</T>
      <View style={[st.champ, focus && { borderColor: C.bleu, backgroundColor: C.carte }]}>
        <TextInput placeholderTextColor={C.gris} {...p} secureTextEntry={mdp && !voir} onFocus={e => { setFocus(true); p.onFocus?.(e); }} onBlur={e => { setFocus(false); p.onBlur?.(e); }}
          style={[{ flex: 1, fontFamily: F.r, fontSize: 16, color: C.texte, paddingVertical: 14 }, p.multiline && { minHeight: 70, textAlignVertical: 'top' }]} />
        {mdp && (
          <Pressable onPress={() => setVoir(!voir)} hitSlop={12} accessibilityLabel={voir ? 'Cacher le mot de passe' : 'Afficher le mot de passe'}>
            <Ic n={voir ? 'visibility_off' : 'visibility'} s={22} c={C.gris} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
const pastilles = () => C.sombre ? { gris: [C.trait, C.gris], bleu: [C.clair, C.texte], vert: ['#1A2E22', C.vert], rouge: ['#3A1F1B', C.rouge], orange: ['#38291A', C.orange] }
  : { gris: ['#ECEBE6', '#55565C'], bleu: ['#E6E8EE', C.nuit], vert: ['#E3EFE6', C.vert], rouge: ['#F7E4DF', C.rouge], orange: ['#F6EAD7', C.orange] };
export const Pastille = ({ t, c }: { t: string; c: 'gris' | 'bleu' | 'vert' | 'rouge' | 'orange' }) => (
  <View style={[st.pastille, { backgroundColor: pastilles()[c][0] }]}><T s={12} g c={pastilles()[c][1]}>{t}</T></View>
);
// Titre de section d'une page, avec un lien à droite.
export const Titre = ({ t, lien, onLien }: { t: string; lien?: string; onLien?: () => void }) => (
  <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 10, marginBottom: 2 }}>
    <T x s={19}>{t}</T>
    {!!lien && <Pressable onPress={onLien} hitSlop={10}><T g s={14} c={C.bleu}>{lien}</T></Pressable>}
  </View>
);
const st = feuille(() => StyleSheet.create({
  carte: { backgroundColor: C.carte, borderRadius: 16, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait }, // trait fin plutôt qu'ombre
  btn: { backgroundColor: C.bleu, borderRadius: 14, paddingVertical: 15, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  btnVide: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: C.bleu },
  pastille: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  champ: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.champ, borderRadius: 12, paddingHorizontal: 16, borderWidth: 1.5, borderColor: C.trait },
}));

// Accueil : composé par l'artisan lui-même, comme les widgets de l'iPhone (maquette PlusWidgets.dc.html de la planche).
// Rester appuyé sur une case : les cases tremblent ; on les fait glisser au doigt où l'on veut, − retire, tirer le bord droit ou le bas
// change la taille (petite / rectangle / grande), + (à côté de Terminé) montre les cases absentes en aperçu. Composition gardée sur le serveur par utilisateur (/api/me/accueil).
// Glisser fait avec PanResponder de React Native (pas besoin de reanimated / gesture-handler, donc pas de recompilation).
import { router } from 'expo-router';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, LayoutAnimation, Modal, PanResponder, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';
import { API, api, entete } from '../../src/api';
import { C, F, Ic, Icone, T } from '../../src/theme';
import { Initiale, Monte, anime, ecranPret, st, useDefile, vibre } from '../../src/ui';
import { useApi } from '../../src/useApi';

type Taille = 's' | 'm' | 'l';
type Case = { k: string; t: Taille };
const CAT: Record<string, { nom: string; desc: string; def: Taille; ic: Icone; lien: string; fonce?: boolean }> = {
  rdv: { nom: 'Prochain rendez-vous', desc: 'Carte du quartier et heure', def: 'm', ic: 'event', lien: '/carte', fonce: true },
  chantier: { nom: 'Chantier en cours', desc: 'Photo et avancement', def: 'm', ic: 'construction', lien: '/chantiers', fonce: true },
  ca: { nom: 'Chiffre d’affaires', desc: 'CA de l’année et sa courbe', def: 'm', ic: 'bar_chart', lien: '/analyse', fonce: true },
  clients: { nom: 'Clients', desc: 'Nombre et derniers clients', def: 's', ic: 'groups', lien: '/clients' },
  mails: { nom: 'E-mails', desc: 'Messages des clients non lus', def: 'm', ic: 'mail', lien: '/mails' },
  depenses: { nom: 'Dépenses', desc: 'Achats du mois', def: 's', ic: 'shopping_cart', lien: '/depenses' },
  devis: { nom: 'Devis en attente', desc: 'Envoyés, sans réponse', def: 's', ic: 'description', lien: '/devis' },
  impayes: { nom: 'À encaisser', desc: 'Factures pas encore payées', def: 'm', ic: 'euro', lien: '/factures' },
  agenda: { nom: 'Aujourd’hui', desc: 'Les rendez-vous du jour', def: 'm', ic: 'calendar_month', lien: '/agenda' },
  notes: { nom: 'Notes de chantier', desc: 'Dernière note dictée', def: 's', ic: 'sticky_note_2', lien: '/notes' },
};
const DEFAUT: Case[] = [{ k: 'rdv', t: 'm' }, { k: 'chantier', t: 'm' }, { k: 'ca', t: 's' }, { k: 'clients', t: 's' }, { k: 'mails', t: 's' }, { k: 'depenses', t: 's' }];
const DIM = { s: [1, 1], m: [2, 1], l: [2, 2] } as const;
const APRES: Record<Taille, Taille> = { s: 'm', m: 'l', l: 's' };
const NOM_TAILLE = { s: 'petite case', m: 'rectangle', l: 'grande case' };
const FS = { s: 24, m: 30, l: 38 };
const H = 150, GAP = 12;

// Cases posées sur 2 colonnes, chaque case dans le 1er trou où elle tient (comme grid-auto-flow: dense).
function placer(ws: Case[]) {
  const occ: boolean[][] = []; let bas = 0;
  const pos = ws.map(w => {
    const [cw, rh] = DIM[w.t];
    for (let r = 0; ; r++) for (let c = 0; c + cw <= 2; c++) {
      let libre = true;
      for (let i = 0; i < rh; i++) for (let j = 0; j < cw; j++) if (occ[r + i]?.[c + j]) libre = false;
      if (!libre) continue;
      for (let i = 0; i < rh; i++) for (let j = 0; j < cw; j++) (occ[r + i] ||= [])[c + j] = true;
      bas = Math.max(bas, r + rh);
      return { r, c, cw, rh };
    }
  });
  return { pos, bas };
}

const auj = () => new Date().toISOString().slice(0, 10);
const eur = (n: number) => `${Math.round(n || 0).toLocaleString('fr-FR')} €`;
const heure = (d: string) => (d.includes('T') ? d.slice(11, 16) : 'Journée');
const dans = (d: string) => {
  if (!d.includes('T')) return '';
  const m = Math.round((+new Date(d) - Date.now()) / 6e4);
  return m < 0 ? 'en cours' : m < 60 ? `dans ${m} min` : m < 24 * 60 ? `dans ${Math.floor(m / 60)} h` : '';
};
const ville = (a?: string) => (a || '').split(/\n|,/).map(s => s.trim()).filter(Boolean).pop()?.replace(/^\d{5}\s*/, '') || '';

// Chiffre qui monte jusqu'à sa valeur, rétréci s'il ne tient pas.
function Chiffre({ v, e, s, c }: { v: number; e?: boolean; s: number; c?: string }) {
  const x = useDefile(v);
  return <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.x, fontSize: s, letterSpacing: -1, color: c || C.texte, fontVariant: ['tabular-nums'] }}>{e ? eur(x) : Math.round(x)}</Text>;
}
// Courbe du CA faite de petits traits (pas de module de dessin installé), qui se trace de gauche à droite.
function Courbe({ pts, w, h }: { pts: number[]; w: number; h: number }) {
  const v = useRef(new Animated.Value(anime() ? 0 : 1)).current;
  useEffect(() => { if (anime()) Animated.timing(v, { toValue: 1, duration: 1000, delay: 300, useNativeDriver: true }).start(); }, []);
  const max = Math.max(...pts, 1), n = pts.length - 1;
  const xy = pts.map((p, i) => [(i * w) / n, h - 3 - (p / max) * (h - 8)]);
  const yA = (x: number) => { const i = Math.min(n - 1, Math.floor((x / w) * n)), [x1, y1] = xy[i], [x2, y2] = xy[i + 1]; return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1 || 1); };
  const N = 36;
  return (
    <View style={{ width: w, height: h }} pointerEvents="none">
      {Array.from({ length: N }, (_, j) => { const x = (j + 0.5) * (w / N), y = yA(x); return (
        <Animated.View key={'a' + j} style={{ position: 'absolute', left: j * (w / N), width: w / N + 0.6, top: y, height: h - y, backgroundColor: 'rgba(255,255,255,.1)', opacity: v.interpolate({ inputRange: [j / N, Math.min(1, (j + 1) / N)], outputRange: [0, 1], extrapolate: 'clamp' }) }} />
      ); })}
      {xy.slice(0, -1).map(([x1, y1], i) => {
        const [x2, y2] = xy[i + 1], len = Math.hypot(x2 - x1, y2 - y1);
        return <Animated.View key={i} style={{ position: 'absolute', left: (x1 + x2) / 2 - len / 2, top: (y1 + y2) / 2 - 1, width: len + 1, height: 2.2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,.85)', transform: [{ rotate: `${Math.atan2(y2 - y1, x2 - x1)}rad` }], opacity: v.interpolate({ inputRange: [i / n, (i + 1) / n], outputRange: [0, 1], extrapolate: 'clamp' }) }} />;
      })}
    </View>
  );
}
// Barres des dépenses qui poussent du bas.
function Barre({ k, i, actif }: { k: number; i: number; actif: boolean }) {
  const v = useRef(new Animated.Value(anime() ? 1 : 0)).current;
  const [h, setH] = useState(0);
  useEffect(() => { if (h && anime()) Animated.timing(v, { toValue: 0, duration: 600, delay: 200 + i * 60, useNativeDriver: true }).start(); }, [h]);
  return (
    <View style={{ flex: 1, height: `${Math.max(6, k * 100)}%`, borderRadius: 4, overflow: 'hidden' }} onLayout={e => setH(e.nativeEvent.layout.height)}>
      <Animated.View style={{ flex: 1, borderRadius: 4, backgroundColor: actif ? C.bleu : C.trait, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) }] }} />
    </View>
  );
}
// Photo qui avance lentement (zoom de 18 s).
function Lente({ uri }: { uri: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (anime()) Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 18000, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 18000, useNativeDriver: true })])).start(); }, []);
  return <Animated.Image source={{ uri, headers: entete() }} resizeMode="cover" style={[StyleSheet.absoluteFill, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]} />;
}
// Voile sombre en bas d'une image pour lire le texte blanc (dégradé fait de bandes).
const Voile = () => <>{Array.from({ length: 20 }, (_, i) => <View key={i} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: `${i * 5}%`, height: "5%", backgroundColor: `rgba(14,22,40,${(0.92 * ((i + 1) / 20) ** 1.6).toFixed(3)})` }} />)}</>;
const Lbl = ({ t, c }: { t: string; c?: string }) => <T g s={12} c={c || C.gris} lignes={1} style={c === '#DAD9D4' && { textShadowColor: 'rgba(0,0,0,.7)', textShadowRadius: 6 }}>{t}</T>;
const Bas = ({ children }: { children: ReactNode }) => <View style={{ position: 'absolute', left: 14, right: 14, bottom: 12 }}>{children}</View>;

// Ce que montre chaque case, selon sa taille.
function Contenu({ w, larg, ht, d }: { w: Case; larg: number; ht: number; d: any }) {
  const { k, t } = w, fs = FS[t], nb = { s: 2, m: 2, l: 6 }[t], blanc = '#fff', pale = '#DAD9D4';
  const pad = { padding: 14, paddingHorizontal: 16, flex: 1 } as const;
  if (k === 'rdv') {
    const r = (d.k.rdv || []).find((x: any) => (x.debut.includes("T") ? +new Date(x.debut) > Date.now() - 30 * 6e4 : x.debut >= auj()));
    const pt = r && d.pts.find((p: any) => p.k === 'rdv' && p.id === r.id);
    if (!r) return <View style={pad}><Lbl t="Prochain rendez-vous" c={pale} /><T x s={18} c={blanc} style={{ marginTop: 8 }}>Rien cette semaine</T></View>;
    const ad = r.lieu || r.client_adresse, q = dans(r.debut);
    return <>
      {pt?.lat != null && API ? <WebView pointerEvents="none" source={{ uri: `${API}/carte.html?mini=1&encre=1${C.sombre ? '&nuit=1' : ''}#${encodeURIComponent(JSON.stringify([pt]))}` }} style={{ position: 'absolute', left: 0, right: 0, top: -0.62 * ht, height: 1.6 * ht, backgroundColor: C.nuit }} scrollEnabled={false} /> : null}
      <Voile />
      <Bas>
        <Lbl t={`${t === 's' ? 'Rendez-vous' : 'Prochain rendez-vous'}${q ? ` · ${q}` : r.debut.slice(0, 10) !== auj() ? ` · ${new Date(r.debut.slice(0, 10) + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}` : ''}`} c={pale} />
        <T x s={fs} c={blanc} style={{ letterSpacing: -1 }}>{heure(r.debut)}</T>
        <T g s={13} c="#E4E9F5" lignes={t === 'l' ? 2 : 1}>{[r.client_nom || r.titre, ville(ad)].filter(Boolean).join(' · ')}</T>
        {t === 'l' && !!ad && <T s={12} c={pale} lignes={2} style={{ marginTop: 2 }}>{r.titre} — {ad.replace(/\n/g, ', ')}</T>}
      </Bas>
    </>;
  }
  if (k === 'chantier') {
    const ch = (d.k.chantiers || []).filter((c: any) => c.statut === 'en_cours').sort((a: any, b: any) => (b.photo_id ? 1 : 0) - (a.photo_id ? 1 : 0))[0];
    if (!ch) return <View style={pad}><Lbl t="Chantier en cours" c={pale} /><T x s={18} c={blanc} style={{ marginTop: 8 }}>Aucun en ce moment</T></View>;
    const av = ch.avancement || 0;
    return <>
      {ch.photo_id && API ? <Lente uri={`${API}/api/photos/${ch.photo_id}/image`} /> : null}
      <Voile />
      <View style={{ position: 'absolute', right: 12, top: 12, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(255,255,255,.94)' }}><T x s={12} c="#0E1628">{av} %</T></View>
      <Bas>
        <Lbl t="Chantier en cours" c={pale} />
        <T x s={t === 'l' ? 24 : 18} c={blanc} lignes={1}>{ch.client_nom || ch.nom}</T>
        {t !== 's' && <T s={12} c={pale} lignes={1}>{ch.nom}{ch.date_fin_prevue ? ` · fin prévue le ${ch.date_fin_prevue.split('-').reverse().join('/')}` : ''}</T>}
        <View style={{ height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,.25)', marginTop: 8 }}><View style={{ width: `${av}%`, height: 5, borderRadius: 3, backgroundColor: blanc }} /></View>
      </Bas>
    </>;
  }
  if (k === 'ca') {
    const y = new Date().getFullYear(), ilYa = `${y - 1}${auj().slice(4)}`, ca: [string, number][] = d.k.ca || [];
    const ht = ca.filter(([x]) => x.startsWith(String(y))).reduce((s, [, h]) => s + h, 0);
    const avant = ca.filter(([x]) => x.startsWith(String(y - 1)) && x <= ilYa).reduce((s, [, h]) => s + h, 0);
    const pts = [0];
    for (let m = 0; m <= new Date().getMonth(); m++) pts.push(pts[pts.length - 1] + ca.filter(([x]) => x.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`)).reduce((s, [, h]) => s + h, 0));
    const delta = avant > 0 ? Math.round(((ht - avant) / avant) * 100) : null;
    return <View style={[pad, { paddingBottom: 0 }]}>
      <Lbl t={`CA ${y} (HT)`} c="rgba(255,255,255,.6)" />
      <Chiffre v={ht} e s={fs} c={blanc} />
      {delta != null && <T g s={12} c="rgba(255,255,255,.75)">{delta >= 0 ? '+' : ''}{delta} % sur {y - 1} à cette date</T>}
      <View style={{ flex: 1, justifyContent: 'flex-end', marginHorizontal: -16 }}><Courbe pts={pts} w={larg} h={t === 'l' ? 150 : t === 'm' ? 52 : 40} /></View>
    </View>;
  }
  if (k === 'clients') {
    const cl = d.clients || [], mois = auj().slice(0, 7), neufs = cl.filter((c: any) => (c.created_at || '').startsWith(mois)).length;
    return <View style={pad}>
      <Lbl t="Clients" />
      <Chiffre v={cl.length} s={fs} />
      {neufs > 0 && <T g s={12} c={C.bleu}>+{neufs} ce mois</T>}
      {t === 's' ? (
        <View style={{ flexDirection: 'row', marginTop: 'auto' }}>
          {cl.slice(0, 3).map((c: any, i: number) => <View key={c.id} style={{ marginLeft: i ? -8 : 0, borderWidth: 2, borderColor: C.carte, borderRadius: 17 }}><Initiale nom={c.nom} taille={30} plein={i === 0} /></View>)}
        </View>
      ) : cl.slice(0, t === 'l' ? 6 : 2).map((c: any) => (
        <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}><Initiale nom={c.nom} taille={28} /><T g s={13} lignes={1} style={{ flex: 1 }}>{c.nom}</T>{t === 'l' && <T s={12} c={C.gris} lignes={1}>{ville(c.adresse)}</T>}</View>
      ))}
    </View>;
  }
  if (k === 'mails') {
    const m = d.k.mails || [], n = d.k.non_lus || 0;
    return <View style={[pad, { overflow: 'hidden' }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Lbl t="E-mails" />
        {n > 0 && <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: C.bleu, alignItems: 'center', justifyContent: 'center' }}><T x s={11} c={C.encre}>{n}</T></View>}
      </View>
      {!m.length && <T g s={15} style={{ marginTop: 10 }}>Aucun e-mail non lu</T>}
      {m.slice(0, nb).map((e: any) => (
        <View key={e.id} style={{ marginTop: 9 }}>
          <T g s={13} lignes={1}>{e.client_nom || e.de}</T>
          <T s={12} c={C.gris} lignes={t === 'l' ? 2 : 1}>{(e.apercu || e.sujet || '').replace(/\s+/g, ' ')}</T>
        </View>
      ))}
    </View>;
  }
  if (k === 'depenses') {
    const dep = d.depenses || [], now = new Date();
    const cles = Array.from({ length: 6 }, (_, i) => { const x = new Date(now.getFullYear(), now.getMonth() - 5 + i, 15); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; });
    const tot = cles.map(c => dep.filter((x: any) => (x.date || '').startsWith(c)).reduce((s: number, x: any) => s + (x.ttc || 0), 0)), max = Math.max(...tot, 1);
    return <View style={pad}>
      <Lbl t={`Dépenses · ${now.toLocaleDateString('fr-FR', { month: 'short' })}`} />
      <Chiffre v={tot[5]} e s={fs} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, flex: 1, minHeight: 24, marginTop: 8 }}>
        {tot.map((x, i) => <Barre key={cles[i]} k={x / max} i={i} actif={i === 5} />)}
      </View>
      {t === 'l' && dep.slice(0, 3).map((x: any) => (
        <View key={x.id} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}><T g s={13} lignes={1} style={{ flex: 1 }}>{x.fournisseur || x.libelle || 'Achat'}</T><T s={13}>{eur(x.ttc)}</T></View>
      ))}
    </View>;
  }
  if (k === 'devis') {
    const l = d.k.devis_a_relancer || [], att = d.k.devis_attente || { nb: 0, montant: 0 };
    return <View style={[pad, { overflow: 'hidden' }]}>
      <Lbl t="Devis en attente" />
      <Chiffre v={att.nb} s={fs} />
      <T g s={12} c={C.bleu} lignes={1}>{att.nb ? `${eur(att.montant)} en tout` : 'Tous ont une réponse'}</T>
      {t !== 's' && l.slice(0, t === 'l' ? 6 : 2).map((x: any) => (
        <View key={x.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 8 }}><T g s={13} lignes={1} style={{ flex: 1 }}>{x.client_nom || x.numero}</T><T s={13}>{eur(x.total_ttc)}</T></View>
      ))}
    </View>;
  }
  if (k === 'impayes') {
    const tot = d.k.a_encaisser || 0, ret = d.k.en_retard || 0;
    return <View style={pad}>
      <Lbl t="À encaisser" />
      <Chiffre v={tot} e s={fs} />
      <T g s={12} c={ret ? C.rouge : C.gris} lignes={1}>{ret ? `dont ${eur(ret)} en retard` : 'rien en retard'}</T>
      {t === 'l' && (d.k.factures_retard || []).slice(0, 4).map((f: any) => (
        <View key={f.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 8 }}><T g s={13} lignes={1} style={{ flex: 1 }}>{f.client_nom || f.numero}</T><T s={13}>{eur(f.total_ttc - f.regle)}</T></View>
      ))}
      <View style={{ marginTop: 'auto', height: 8, borderRadius: 4, backgroundColor: C.trait, overflow: 'hidden' }}><View style={{ width: `${tot ? (ret / tot) * 100 : 0}%`, height: 8, backgroundColor: C.rouge }} /></View>
    </View>;
  }
  if (k === 'agenda') {
    const tous = d.k.rdv || [], jour = tous.filter((r: any) => r.debut.startsWith(auj()));
    const montre = t === 'l' ? tous.slice(0, 6) : (jour.length ? jour : tous).slice(0, t === 's' ? 2 : 3);
    return <View style={[pad, { overflow: 'hidden' }]}>
      <Lbl t={`Aujourd’hui · ${jour.length ? `${jour.length} rendez-vous` : 'rien'}`} />
      {montre.map((r: any) => (
        <View key={r.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'baseline', marginTop: 8, opacity: r.debut.startsWith(auj()) ? 1 : 0.55 }}>
          <T x s={15} style={{ width: 46 }}>{r.debut.startsWith(auj()) ? heure(r.debut) : new Date(r.debut.slice(0, 10) + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short' })}</T>
          <T g s={13} lignes={1} style={{ flex: 1 }}>{r.client_nom || r.titre}</T>
        </View>
      ))}
      {!montre.length && <T g s={15} style={{ marginTop: 10 }}>Journée libre</T>}
    </View>;
  }
  // notes
  const ns = d.notes || [], n0 = ns[0];
  const meme = n0 ? ns.filter((x: any) => (n0.chantier_id ? x.chantier_id === n0.chantier_id : n0.client_id ? x.client_id === n0.client_id : !x.chantier_id && !x.client_id)).length : 0;
  return <View style={[pad, { overflow: 'hidden' }]}>
    <Lbl t="Notes de chantier" />
    {n0 ? <>
      <T x s={15} lignes={1} style={{ marginTop: 4 }}>{meme} pour {n0.chantier_nom || n0.client_nom || 'vous'}</T>
      <T s={12} c={C.gris} lignes={t === 'l' ? 12 : t === 'm' ? 3 : 4} style={{ marginTop: 6, lineHeight: 17 }}>{n0.texte}</T>
    </> : <T g s={15} style={{ marginTop: 8 }}>Aucune note</T>}
  </View>;
}

// Aperçu d'une case dans la feuille d'ajout : la vraie case, avec les vraies données, rétrécie à 80 %.
const K = 0.8;
function Apercu({ w, d, larg, col }: { w: Case; d: any; larg: number; col: number }) {
  const ww = w.t === 's' ? col : larg, hh = w.t === 'l' ? 2 * H + GAP : H, c = CAT[w.k];
  return (
    <View pointerEvents="none" style={{ width: ww * K, height: hh * K, alignSelf: 'center' }}>
      <View style={{ position: 'absolute', width: ww, height: hh, left: (ww * K - ww) / 2, top: (hh * K - hh) / 2, transform: [{ scale: K }] }}>
        <View style={[s.case, { backgroundColor: c.fonce ? C.nuit : C.carte, borderColor: c.fonce ? 'transparent' : C.trait }]}>
          <Contenu w={w} larg={ww} ht={hh} d={d} />
        </View>
      </View>
    </View>
  );
}

export default function Accueil() {
  const me = useApi<any>('me');
  const dash = useApi<any>('dashboard');
    const clients = useApi<any[]>('clients'), depenses = useApi<any[]>('depenses'), notes = useApi<any[]>('notes');
  const [pts, setPts] = useState<any[]>([]);
  const [ws, setWs] = useState<Case[] | null>(null);
  const [edit, setEdit] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const [fige, setFige] = useState(false); // doigt encore posé après l'appui long : la page ne défile pas, la case peut partir tout de suite
  const pan = useRef(new Animated.ValueXY()).current;
  const [ajout, setAjout] = useState(false);
  const [resize, setResize] = useState(false); // bord d'une case tiré au doigt : la page ne défile pas
  const jig = useRef(new Animated.Value(0)).current;
  const { width: W, height: haut } = useWindowDimensions(), larg = W - 32, col = (larg - GAP) / 2;
  const bas = useSafeAreaInsets().bottom;

  useEffect(() => { api<any>('me/accueil').then(r => setWs(r.accueil || DEFAUT), () => setWs(DEFAUT)); }, []);
  useEffect(() => { if (ws && (dash.data || dash.erreur)) ecranPret(); }, [ws, dash.data, dash.erreur]);
  const carte = ajout || !!ws?.some(w => w.k === 'rdv'); // la feuille d'ajout montre aussi la mini-carte
  useEffect(() => { if (dash.data && carte) api('carte?jours=7').then(setPts, () => {}); }, [dash.data, carte]);
  // Tremblement des cases en mode modification (une case sur deux dans l'autre sens, comme l'iPhone).
  useEffect(() => {
    if (!edit || !anime()) { jig.setValue(0); return; }
    const a = Animated.loop(Animated.sequence([Animated.timing(jig, { toValue: 1, duration: 130, useNativeDriver: true }), Animated.timing(jig, { toValue: -1, duration: 130, useNativeDriver: true })]));
    a.start(); return () => a.stop();
  }, [edit]);

  const changer = (l: Case[]) => {
    if (anime()) LayoutAnimation.configureNext(LayoutAnimation.create(280, 'easeInEaseOut', 'scaleXY'));
    setWs(l);
    api('me/accueil', { accueil: l }, 'PUT').catch(e => Alert.alert('Pas enregistré', e.message));
  };
  const toucher = (w: Case) => { if (!edit) router.push(w.k === 'chantier' && chantierId() ? `/chantier/${chantierId()}` as any : CAT[w.k].lien as any); };
  const chantierId = () => (dash.data?.chantiers || []).filter((c: any) => c.statut === 'en_cours').sort((a: any, b: any) => (b.photo_id ? 1 : 0) - (a.photo_id ? 1 : 0))[0]?.id;
  const relire = () => { vibre(); [me, dash, clients, depenses, notes].forEach(x => x.relire()); };
  const d = { k: dash.data || {}, pts, clients: clients.data, depenses: depenses.data, notes: notes.data };
  const { pos, bas: rangs } = placer(ws || []);
  const boite = (p: { r: number; c: number; cw: number; rh: number }) => ({ x: p.c * (col + GAP), y: p.r * (H + GAP), w: p.cw === 2 ? larg : col, h: p.rh * H + (p.rh - 1) * GAP });

  // Glisser une case au doigt (mode modification). Un PanResponder par case, créé une fois : il lit l'état du moment dans `vif`.
  // La case suit le doigt ; dès que son centre passe sur une autre case, elle prend sa place dans la liste (les autres se poussent).
  const vif = useRef<any>({}); vif.current = { ws, pos, edit, boite, larg, col };
  const glisseurs = useRef<Record<string, any>>({}).current;
  const depart = useRef({ x: 0, y: 0, sur: '' });
  const finir = (k: string) => {
    const { ws, pos, boite } = vif.current, i = ws.findIndex((w: Case) => w.k === k);
    const b = boite(pos[i]);
    Animated.spring(pan, { toValue: { x: b.x, y: b.y }, useNativeDriver: false, friction: 7 }).start(() => setDrag(null));
    api('me/accueil', { accueil: ws }, 'PUT').catch(e => Alert.alert('Pas enregistré', e.message));
  };
  const glisseur = (k: string) => glisseurs[k] ||= PanResponder.create({
    onStartShouldSetPanResponderCapture: () => vif.current.edit,
    onMoveShouldSetPanResponderCapture: () => vif.current.edit, // rester appuyé puis glisser sans lever le doigt
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      const { ws, pos, boite } = vif.current, b = boite(pos[ws.findIndex((w: Case) => w.k === k)]);
      depart.current = { x: b.x, y: b.y, sur: '' };
      pan.setValue({ x: b.x, y: b.y }); setDrag(k); vibre();
    },
    onPanResponderMove: (_, g) => {
      const x = depart.current.x + g.dx, y = depart.current.y + g.dy;
      pan.setValue({ x, y });
      const { ws, pos, boite } = vif.current, i = ws.findIndex((w: Case) => w.k === k), b = boite(pos[i]);
      const cx = x + b.w / 2, cy = y + b.h / 2;
      const j = pos.findIndex((p: any, n: number) => { const q = boite(p); return n !== i && cx >= q.x && cx <= q.x + q.w && cy >= q.y && cy <= q.y + q.h; });
      // ponytail: même case visée deux fois de suite = ignorée (évite le va-et-vient entre cases de tailles différentes).
      if (j < 0 || ws[j].k === depart.current.sur) { if (j < 0) depart.current.sur = ''; return; }
      depart.current.sur = ws[j].k;
      const l = ws.slice(), [m] = l.splice(i, 1); l.splice(j, 0, m);
      if (anime()) LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
      vibre(); setWs(l);
    },
    onPanResponderRelease: () => finir(k),
    onPanResponderTerminate: () => finir(k),
  });
  // Changer la taille en tirant le bord droit ou le bas d'une case (mode modification), comme les widgets.
  // La taille suit le doigt : largeur > moitié entre 1 et 2 colonnes = 2 colonnes, pareil pour la hauteur.
  const debut = useRef({ w: 0, h: 0, t: 's' as Taille }).current;
  const tailleurs = useRef<Record<string, any>>({}).current;
  const finTaille = () => { setResize(false); api('me/accueil', { accueil: vif.current.ws }, 'PUT').catch(e => Alert.alert('Pas enregistré', e.message)); };
  const tailleur = (k: string) => tailleurs[k] ||= PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      const { ws, pos, boite } = vif.current, i = ws.findIndex((w: Case) => w.k === k), b = boite(pos[i]);
      Object.assign(debut, { w: b.w, h: b.h, t: ws[i].t }); setResize(true); vibre();
    },
    onPanResponderMove: (_, g) => {
      const { ws, larg, col } = vif.current, i = ws.findIndex((w: Case) => w.k === k);
      const deux = debut.w + g.dx > (col + larg) / 2, haute = debut.h + g.dy > H * 1.5 + GAP / 2;
      // Pas de case haute et étroite : tirer le bas d'une petite case la fait grande, rétrécir une grande en largeur la fait petite.
      const t: Taille = haute ? (deux || debut.t !== 'l' ? 'l' : 's') : deux ? 'm' : 's';
      if (i < 0 || ws[i].t === t) return;
      if (anime()) LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'scaleXY'));
      vibre(); setWs(ws.map((w: Case) => (w.k === k ? { k, t } : w)));
    },
    onPanResponderRelease: finTaille,
    onPanResponderTerminate: finTaille,
  });
  const absents = Object.keys(CAT).filter(k => !ws?.some(w => w.k === k));
  const salut = (h: number) => h >= 5 && h < 12 ? 'Bonjour' : h >= 12 && h < 18 ? 'Bon après-midi' : 'Bonsoir';
  const maintenant = new Date(), prenom = (me.data?.user?.nom || '').split(' ')[0];
  const date = maintenant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.fond }}>
      <ScrollView scrollEnabled={!drag && !fige && !resize} contentContainerStyle={{ padding: 16, paddingBottom: 130 }}
        refreshControl={<RefreshControl enabled={!edit} refreshing={dash.charge} onRefresh={relire} colors={[C.bleu]} tintColor={C.bleu} progressBackgroundColor={C.carte} />}>
        <Monte>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <T g s={14} c={C.gris} style={{ textTransform: 'capitalize' }}>{date}</T>
            <T x s={28} style={{ letterSpacing: -0.5 }}>{salut(maintenant.getHours())}{prenom ? ` ${prenom}` : ''}</T>
          </View>
          {edit ? <>
            <Pressable onPress={() => setAjout(true)} accessibilityLabel="Ajouter une case" style={[s.rond, { backgroundColor: C.carte }]}><Ic n="add" s={20} /></Pressable>
            <Pressable onPress={() => setEdit(false)} style={[s.gelule, { backgroundColor: C.bleu }]}><T x s={14} c={C.encre}>Terminé</T></Pressable>
          </> : <>
            <Pressable onPress={() => router.push('/entreprise')} hitSlop={6} accessibilityLabel="Mon entreprise et mon compte"><Initiale nom={me.data?.user?.nom} taille={42} plein /></Pressable>
          </>}
        </View>
        </Monte>
        {!!dash.erreur && <T c={C.rouge} style={{ marginTop: 8 }}>{dash.erreur}</T>}

        {!ws || !dash.data ? <ActivityIndicator color={C.bleu} style={{ marginTop: 40 }} /> : (
          <View style={{ height: Math.max(0, rangs * (H + GAP) - GAP), marginTop: 14 }}>
            {ws.map((w, i) => {
              const b = boite(pos[i]!), wd = b.w, ht = b.h, c = CAT[w.k], tenue = drag === w.k;
              const rot = jig.interpolate({ inputRange: [-1, 1], outputRange: i % 2 ? ['1deg', '-1deg'] : ['-1deg', '1deg'] });
              return (
                <Animated.View key={w.k} style={tenue
                  ? { position: 'absolute', left: 0, top: 0, width: wd, height: ht, zIndex: 10, elevation: 12, transform: [...pan.getTranslateTransform(), { scale: 1.05 }] }
                  : { position: 'absolute', left: b.x, top: b.y, width: wd, height: ht }}>
                  <Monte n={i + 1}>
                    <Animated.View style={{ width: wd, height: ht, transform: [{ rotate: tenue ? '0deg' : rot }] }}>
                      <View style={{ flex: 1 }} {...glisseur(w.k).panHandlers}>
                        <Pressable onPress={() => toucher(w)} onLongPress={() => { if (!edit) { vibre(); setEdit(true); setFige(true); } }} onPressOut={() => setFige(false)} delayLongPress={450}
                          accessibilityLabel={c.nom}
                          style={({ pressed }) => [s.case, { backgroundColor: c.fonce ? C.nuit : C.carte, borderColor: c.fonce ? 'transparent' : C.trait }, pressed && !edit && { transform: [{ scale: 0.97 }] }]}>
                          <Contenu w={w} larg={wd} ht={ht} d={d} />
                        </Pressable>
                      </View>
                      {edit && !tenue && <>
                        <Pressable onPress={() => changer(ws.filter(x => x.k !== w.k))} hitSlop={8} accessibilityLabel={`Retirer ${c.nom}`} style={[s.moins]}><Ic n="remove" s={16} c="#fff" /></Pressable>
                        {[s.bordD, s.bordB].map((b, j) => (
                          <View key={j} {...tailleur(w.k).panHandlers} onTouchStart={() => setResize(true)} style={b} accessible accessibilityRole="adjustable"
                            accessibilityLabel={`Taille de ${c.nom} : ${NOM_TAILLE[w.t]}`} accessibilityActions={[{ name: 'activate' }]}
                            onAccessibilityAction={() => changer(ws.map(x => (x.k === w.k ? { k: x.k, t: APRES[x.t] } : x)))}>
                            <View style={[s.poignee, j ? { width: 40, height: 8 } : { width: 8, height: 40 }]} />
                          </View>
                        ))}
                      </>}
                    </Animated.View>
                  </Monte>
                </Animated.View>
              );
            })}
          </View>
        )}
        {ws && !ws.length && <Pressable onPress={() => { setEdit(true); setAjout(true); }} style={[s.gelule, { backgroundColor: C.bleu, alignSelf: 'flex-start', marginTop: 16 }]}><T x s={14} c={C.encre}>Ajouter des cases</T></Pressable>}

      </ScrollView>

      <Modal visible={ajout} transparent animationType="slide" onRequestClose={() => setAjout(false)}>
        <Pressable style={st.fond} onPress={() => setAjout(false)}>
          <Pressable style={[st.tiroir, { paddingBottom: bas + 16, backgroundColor: C.fond }]}>
            <View style={st.poignee} />
            <View><T x s={22}>Ajouter une case</T><T s={13} c={C.gris}>Touchez une case pour l'ajouter. Sur l'accueil, tirez ses bords pour l'agrandir ou la réduire.</T></View>
            <ScrollView style={{ maxHeight: haut * 0.72 }} contentContainerStyle={{ gap: 24, paddingBottom: 8 }}>
              {!absents.length && <T s={14} c={C.gris} style={{ marginTop: 6 }}>Toutes les cases sont déjà sur votre accueil.</T>}
              {absents.map(k => {
                const w: Case = { k, t: CAT[k].def };
                return (
                  <Pressable key={k} onPress={() => { vibre(); setAjout(false); changer([...(ws || []), w]); }} accessibilityLabel={`Ajouter ${CAT[k].nom}`} style={({ pressed }) => [{ gap: 8 }, pressed && { transform: [{ scale: 0.97 }] }]}>
                    <Apercu w={w} d={d} larg={larg} col={col} />
                    <View style={{ alignItems: 'center' }}><T g s={15}>{CAT[k].nom}</T><T s={12} c={C.gris}>{CAT[k].desc}</T></View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  case: { flex: 1, borderRadius: 26, overflow: 'hidden', borderWidth: 1 },
  rond: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  gelule: { height: 40, paddingHorizontal: 16, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  moins: { position: 'absolute', left: -6, top: -6, width: 30, height: 30, borderRadius: 15, backgroundColor: '#7A7B82', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  // Poignées des bords : zone de toucher large, trait blanc collé au bord, à l'intérieur de la case (sur Android ce qui dépasse ne reçoit pas le toucher).
  bordD: { position: 'absolute', right: 0, top: '50%', marginTop: -34, width: 34, height: 68, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 4 },
  bordB: { position: 'absolute', bottom: 0, left: '50%', marginLeft: -34, width: 68, height: 34, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  poignee: { borderRadius: 4, backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,0,0,.18)', elevation: 4 },
});

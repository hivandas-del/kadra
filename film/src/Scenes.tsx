import React from "react";
import { AbsoluteFill, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera, Telephone } from "./Camera";
import { C, DOUX, Mots, POLICE, SORTIE, cl, marge, zone } from "./theme";

const W = 1200, H = 750; // fenêtre des captures d'ordinateur (16:10)

// Fond clair + texte à gauche + fenêtre à droite qui arrive en glissant
// Le texte de gauche part avant le fondu et le suivant arrive après : jamais deux textes l'un sur l'autre
const Plateau: React.FC<{ titre: React.ReactNode; children: React.ReactNode }> = ({ titre, children }) => {
  const f = useCurrentFrame(), { durationInFrames: d } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at 85% 20%, #fff 0%, ${C.fond} 60%)` }}>
      <div style={{ position: "absolute", left: 110, top: 0, bottom: 0, width: 500, display: "flex", flexDirection: "column", justifyContent: "center", gap: 28,
        opacity: interpolate(f, [d - 24, d - 15], [1, 0], cl) }}>
        <Sequence from={14} layout="none">{titre}</Sequence>
      </div>
      <div style={{ position: "absolute", left: 650, top: (1080 - H) / 2,
        translate: `${interpolate(f, [0, 30], [80, 0], { ...cl, easing: SORTIE })}px 0`, opacity: interpolate(f, [0, 18], [0, 1], cl) }}>{children}</div>
    </AbsoluteFill>
  );
};
const Sous: React.FC<{ texte: string; debut: number }> = ({ texte, debut }) => (
  <Mots texte={texte} debut={debut} taille={34} poids={500} couleur={C.gris} ecart={2} style={{ letterSpacing: "-0.01em", lineHeight: 1.35 }} />
);
// Anneau bleu qui entoure une zone (en coordonnées de la capture)
const Anneau: React.FC<{ r: { x: number; y: number; w: number; h: number }; debut: number; rayon?: number }> = ({ r, debut, rayon = 18 }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [debut, debut + 14], [0, 1], { ...cl, easing: SORTIE });
  return <div style={{ position: "absolute", left: r.x - 6, top: r.y - 6, width: r.w + 12, height: r.h + 12, borderRadius: rayon,
    border: `3px solid ${C.bleu}`, boxShadow: `0 0 0 ${8 * (1 - t) + 4}px rgba(47,91,234,${0.18 * t})`, opacity: t, scale: String(1.06 - 0.06 * t) }} />;
};

// 1. Accroche : 21 h 47, les notifications des clients s'empilent sur l'écran verrouillé, puis tout est balayé
// [image d'arrivée, appli, de, texte]
export const NOTIFS: [number, string, string, string][] = [
  [14, "Messages", "Mme Lambert", "Bonsoir, vous avez pu faire le devis ?"],
  [30, "Mail", "Cabinet comptable", "Il me manque toujours les factures d’octobre."],
  [44, "Rappels", "Rappel", "Relancer M. Girard : facture impayée depuis 132 jours"],
  [56, "Messages", "M. Roche", "Vous passez quand pour la terrasse ?"],
  [66, "Mail", "SARL Le Fournil", "Re : Travaux sanitaires, on attend le devis"],
  [75, "Rappels", "Rappel", "Devis salle de bain Haddad à envoyer"],
  [82, "Messages", "Mme Demir", "Vous pouvez venir vendredi à 17 h ?"],
  [88, "Mail", "Fournisseur", "Votre facture n° 4471 est disponible"],
  [93, "Messages", "M. Petit", "Et pour la peinture, c’est combien ?"],
  [97, "Mail", "Mme Benali", "Relance : devis cuisine"],
];
const APPLI: Record<string, [string, string]> = {
  Messages: ["#34C759", "M4 5h16v11H9l-5 4z"], // bulle
  Mail: ["#2F7CF6", "M3 6h18v12H3zM3 6l9 7 9-7"], // enveloppe
  Rappels: ["#FF9F0A", "M12 4a5 5 0 0 1 5 5v4l2 3H5l2-3V9a5 5 0 0 1 5-5zM10 19a2 2 0 0 0 4 0"], // cloche
};
const BALAI = 138; // image où tout part
const Notif: React.FC<{ i: number }> = ({ i }) => {
  const f = useCurrentFrame();
  const [t0, app, de, texte] = NOTIFS[i];
  const arrivee = interpolate(f, [t0, t0 + 10], [0, 1], { ...cl, easing: SORTIE });
  const dessus = NOTIFS.filter(([t]) => t <= f && t > t0).length; // notifications arrivées après celle-ci (elle descend)
  const y = 300 + dessus * 84 * arrivee;
  const part = interpolate(f, [BALAI + (9 - i) * 0.8, BALAI + 10 + (9 - i) * 0.8], [0, 1], { ...cl, easing: Easing.in(Easing.cubic) });
  if (f < t0) return null;
  return (
    <div style={{ position: "absolute", left: 14, right: 14, top: y - (1 - arrivee) * 60 - part * 900, opacity: arrivee * (1 - part) * (dessus > 6 ? 0.5 : 1),
      scale: String((0.9 + 0.1 * arrivee) * (1 - Math.max(0, dessus - 5) * 0.02)), filter: `blur(${part * 8}px)`,
      background: "rgba(245,247,250,.82)", borderRadius: 22, padding: "12px 14px", display: "flex", gap: 12, alignItems: "flex-start",
      boxShadow: "0 8px 24px rgba(0,0,0,.25)", fontFamily: POLICE, zIndex: 100 + i }}>
      <div style={{ width: 38, height: 38, borderRadius: 10, background: APPLI[app][0], color: "#fff", fontWeight: 800, fontSize: 20, display: "grid", placeItems: "center", flex: "none" }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d={APPLI[app][1]} /></svg></div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "#555" }}><b style={{ color: "#111" }}>{de}</b><span>maintenant</span></div>
        <div style={{ fontSize: 15, color: "#222", lineHeight: 1.3, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{texte}</div>
      </div>
    </div>
  );
};
export const Accroche: React.FC = () => {
  const f = useCurrentFrame();
  const tremble = f > 80 && f < BALAI ? Math.sin(f * 2.1) * interpolate(f, [80, 120], [0, 2.5], cl) : 0;
  const nb = NOTIFS.filter(([t]) => t <= f).length;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(900px 700px at 72% 50%, #22345E 0%, ${C.nuit} 55%, ${C.nuit2} 100%)` }}>
      <div style={{ position: "absolute", left: 140, top: 0, bottom: 0, width: 1000, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14,
        opacity: interpolate(f, [BALAI + 4, BALAI + 16], [1, 0], cl) }}>
        <Mots texte="Le chantier est fini." debut={6} taille={96} couleur="#fff" />
        <Mots texte="Le bureau, lui, commence." debut={70} taille={96} couleur="#fff" accent={["bureau"]} couleurAccent={C.clair} />
        <div style={{ marginTop: 26, fontFamily: POLICE, fontWeight: 700, fontSize: 34, color: "#FF6B5E", opacity: interpolate(f, [100, 112, BALAI, BALAI + 8], [0, 1, 1, 0], cl) }}>
          {nb} messages sans réponse
        </div>
      </div>
      <div style={{ position: "absolute", left: 1180, top: (1080 - 872) / 2, rotate: `${tremble * 0.3}deg`, translate: `${tremble}px ${interpolate(f, [0, 20], [80, 0], { ...cl, easing: SORTIE })}px` }}>
        <div style={{ width: 418, height: 872, padding: 14, borderRadius: 64, background: "#0B1222", boxShadow: "0 0 0 2px #2A3550 inset, 0 50px 100px -30px rgba(0,0,0,.6)" }}>
          <div style={{ width: 390, height: 844, borderRadius: 50, overflow: "hidden", position: "relative",
            background: "radial-gradient(500px 600px at 20% 10%, #3B5BA9 0%, #1B2B52 50%, #0E1730 100%)" }}>
            <div style={{ position: "absolute", top: 12, left: 135, width: 120, height: 34, borderRadius: 20, background: "#000" }} />
            <div style={{ position: "absolute", top: 96, width: "100%", textAlign: "center", fontFamily: POLICE, color: "#fff" }}>
              <div style={{ fontSize: 20, fontWeight: 600, opacity: 0.85 }}>jeudi 26 novembre</div>
              <div style={{ fontSize: 96, fontWeight: 300, letterSpacing: "-0.02em", lineHeight: 1.05 }}>21:47</div>
            </div>
            {NOTIFS.map((_, i) => <Notif key={i} i={i} />)}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// 2. Promesse : le micro
export const Promesse: React.FC = () => {
  const f = useCurrentFrame();
  const apparait = interpolate(f, [24, 44], [0, 1], { ...cl, easing: SORTIE });
  return (
    <AbsoluteFill style={{ background: C.nuit, alignItems: "center", justifyContent: "center", gap: 70 }}>
      <Mots texte="Et si vous n’aviez qu’à parler ?" taille={110} couleur="#fff" accent={["parler"]} couleurAccent={C.clair} style={{ justifyContent: "center" }} />
      <div style={{ position: "relative", width: 150, height: 150, opacity: apparait, scale: String(0.6 + 0.4 * apparait) }}>
        {[0, 1, 2].map(i => {
          const t = ((f - 30 + i * 14) % 42) / 42;
          return <div key={i} style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px solid ${C.clair}`, opacity: f < 30 ? 0 : 0.6 * (1 - t), scale: String(1 + t * 0.9) }} />;
        })}
        <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: C.bleu, display: "grid", placeItems: "center", boxShadow: "0 20px 50px rgba(47,91,234,.5)" }}>
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// 3. Dictée : les mots arrivent dans le cadre
const DICTEE = "Salle d’eau sous combles chez monsieur Haddad. Receveur extra-plat 90 par 120 avec paroi. Faïence murale, dix-huit mètres carrés. Meuble vasque et WC suspendu.";
export const Dictee: React.FC = () => {
  const f = useCurrentFrame();
  const t = zone("dictee", "txt"), m = zone("dictee", "mic");
  const mots = DICTEE.split(" "), n = Math.floor(interpolate(f, [38, 150], [0, mots.length], cl));
  const ecoute = f > 30;
  return (
    <Plateau titre={<><Mots texte="Vous parlez." taille={96} /><Sous texte="Comme à un collègue. Plusieurs langues sont comprises : le devis sort toujours en français." debut={16} /></>}>
      <Camera capture="dictee" largeur={W} hauteur={H} vues={[[0, { x: 0, y: 0, w: 1440, h: 900 }], [30, marge({ x: t.x, y: m.y, w: t.w, h: t.y + t.h - m.y }, 50)]]}>
        {ecoute && [0, 1].map(i => {
          const p = ((f - 30 + i * 20) % 40) / 40;
          return <div key={i} style={{ position: "absolute", left: m.x, top: m.y, width: m.w, height: m.h, borderRadius: "50%", border: `3px solid ${C.bleu}`, opacity: 0.7 * (1 - p), scale: String(1 + p * 0.6) }} />;
        })}
        <div style={{ position: "absolute", left: t.x + 2, top: t.y + 2, width: t.w - 4, height: t.h - 4, background: "#fff", borderRadius: 14, padding: "14px 18px",
          fontFamily: POLICE, fontSize: 19, lineHeight: 1.5, color: C.nuit, fontWeight: 500 }}>
          {mots.slice(0, n).join(" ")}
          <span style={{ display: "inline-block", width: 2, height: 22, marginLeft: 3, verticalAlign: "-4px", background: C.bleu, opacity: n < mots.length && Math.floor(f / 8) % 2 ? 1 : 0 }} />
        </div>
      </Camera>
    </Plateau>
  );
};

// 4. Devis : les lignes s'écrivent, la caméra descend jusqu'au total
export const Devis: React.FC = () => {
  const f = useCurrentFrame();
  const l = zone("feuille", "lignes"), tt = zone("feuille", "totaux");
  const ecrit = interpolate(f, [30, 120], [0, 1], { ...cl, easing: DOUX });
  return (
    <Plateau titre={<><Mots texte="Kadra rédige." taille={96} /><Sous texte="Désignations propres, vos prix du catalogue, la TVA et les mentions légales." debut={16} /></>}>
      <Camera capture="feuille" largeur={W} hauteur={H} vues={[[0, { x: 330, y: 0, w: 1000, h: 625 }], [30, { x: 300, y: 300, w: 860, h: 538 }], [120, { x: 300, y: 420, w: 860, h: 538 }], [155, { x: tt.x + tt.w + 40 - 760, y: tt.y + tt.h / 2 - 237, w: 760, h: 475 }]]}>
        <div style={{ position: "absolute", left: l.x - 4, width: l.w + 8, top: l.y + 40 + (l.h - 40) * ecrit, height: (l.h - 40) * (1 - ecrit), background: "#fff" }} />
        <div style={{ position: "absolute", left: tt.x - 4, top: tt.y - 4, width: tt.w + 8, height: tt.h + 8, background: "#fff", opacity: interpolate(f, [122, 138], [1, 0], cl) }} />
        {ecrit < 1 && <div style={{ position: "absolute", left: l.x, width: l.w, top: l.y + 40 + (l.h - 40) * ecrit - 2, height: 3, background: C.bleu, opacity: 0.8, boxShadow: `0 0 18px ${C.bleu}` }} />}
        <Anneau r={marge(tt, 8)} debut={162} rayon={14} />
      </Camera>
    </Plateau>
  );
};

// 5. Signature sur le téléphone du client
const Carte: React.FC<{ debut: number; icone: string; texte: string; detail?: string; couleur?: string }> = ({ debut, icone, texte, detail, couleur = C.vert }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [debut, debut + 16], [0, 1], { ...cl, easing: SORTIE });
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, background: "#fff", borderRadius: 24, padding: "20px 26px", width: 520, opacity: t,
      translate: `0 ${30 * (1 - t)}px`, boxShadow: "0 1px 3px rgba(20,33,61,.06), 0 20px 40px -20px rgba(20,33,61,.3)", fontFamily: POLICE }}>
      <div style={{ width: 52, height: 52, borderRadius: 16, background: couleur, color: "#fff", display: "grid", placeItems: "center", fontSize: 28, fontWeight: 800, flex: "none" }}>{icone}</div>
      <div><div style={{ fontSize: 28, fontWeight: 800, color: C.nuit, letterSpacing: "-0.02em" }}>{texte}</div>
        {detail && <div style={{ fontSize: 21, color: C.gris, marginTop: 2 }}>{detail}</div>}</div>
    </div>
  );
};
const SIGNE = "M30 85 C 45 20, 70 20, 62 70 S 70 110, 95 60 C 110 30, 120 95, 140 70 S 175 40, 190 72 C 205 100, 230 45, 255 60 S 300 80, 325 50";
export const Signature: React.FC = () => {
  const f = useCurrentFrame();
  const cv = zone("signature", "canvas"), cs = zone("signature", "case"), bt = zone("signature", "bouton");
  const trace = interpolate(f, [40, 95], [1, 0], { ...cl, easing: DOUX });
  const coche = f > 108, appui = interpolate(f, [125, 131, 140], [1, 0.92, 1], cl);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at 85% 20%, #fff 0%, ${C.fond} 60%)` }}>
      <div style={{ position: "absolute", left: 110, top: 0, bottom: 0, width: 640, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
        <Mots texte="Le client signe sur son téléphone." taille={88} accent={["téléphone"]} />
        <div style={{ height: 24 }} />
        <Carte debut={150} icone="✓" texte="Devis signé" detail="M. Karim Haddad · 5 348,20 € TTC" />
        <Carte debut={168} icone="⌂" texte="Chantier créé" detail="Salle d’eau sous combles, Écully" couleur={C.bleu} />
        <Carte debut={186} icone="€" texte="Facture d’acompte prête" detail="30 % · 1 604,46 €" couleur={C.nuit} />
      </div>
      <div style={{ position: "absolute", left: 1150, top: (1080 - 872) / 2, translate: `0 ${interpolate(f, [0, 30], [60, 0], { ...cl, easing: SORTIE })}px` }}>
        <Telephone capture="signature">
          <svg viewBox="0 0 350 125" style={{ position: "absolute", left: cv.x, top: cv.y, width: cv.w, height: cv.h }}>
            <path d={SIGNE} fill="none" stroke="#14213D" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={trace} />
          </svg>
          {coche && <div style={{ position: "absolute", left: cs.x - 2, top: cs.y - 2, width: cs.w + 4, height: cs.h + 4, borderRadius: 4, background: C.bleu, color: "#fff", fontSize: 13, display: "grid", placeItems: "center" }}>✓</div>}
          <div style={{ position: "absolute", left: bt.x, top: bt.y, width: bt.w, height: bt.h, borderRadius: 20, scale: String(appui), background: f > 125 ? C.vert : "transparent",
            color: "#fff", fontFamily: POLICE, fontWeight: 800, fontSize: 16, display: "grid", placeItems: "center", opacity: f > 125 ? 1 : 0 }}>Signé ✓</div>
        </Telephone>
      </div>
    </AbsoluteFill>
  );
};

// 6. L'argent : relances et « Kadra a fait pour vous »
export const Argent: React.FC = () => {
  const r = zone("accueil", "retard"), k = zone("accueil", "kfait"), a = zone("accueil", "accord");
  return (
    <Plateau titre={<><Mots texte="Les relances partent toutes seules." taille={84} accent={["seules"]} />
      <Sous texte="Kadra suit qui vous doit quoi, relance par e-mail et vous montre ce qu’il a fait." debut={24} /></>}>
      <Camera capture="accueil" largeur={W} hauteur={H} vues={[[0, { x: 0, y: 0, w: 1440, h: 900 }], [50, marge({ x: r.x, y: r.y, w: a.x + a.w - r.x, h: a.y + 300 - r.y }, 30)], [150, marge({ x: a.x, y: a.y, w: k.x + k.w - a.x, h: k.h }, 30)]]}>
        <Anneau r={r} debut={70} rayon={30} />
        <Anneau r={{ x: k.x, y: k.y, w: k.w, h: 230 }} debut={170} rayon={30} />
      </Camera>
    </Plateau>
  );
};

// 7. Et tout le reste
const Vignette: React.FC<{ capture: "mails" | "agenda" | "factures"; titre: string; debut: number }> = ({ capture, titre, debut }) => {
  const f = useCurrentFrame();
  const t = interpolate(f, [debut, debut + 22], [0, 1], { ...cl, easing: SORTIE });
  return (
    <div style={{ opacity: t, translate: `0 ${70 * (1 - t) - interpolate(f, [0, 180], [0, 20])}px`, display: "flex", flexDirection: "column", gap: 22, alignItems: "flex-start" }}>
      <Camera capture={capture} largeur={540} hauteur={338} rayon={20} vues={[[0, { x: 0, y: 0, w: 1440, h: 900 }]]} />
      <div style={{ fontFamily: POLICE, fontWeight: 800, fontSize: 40, color: C.nuit, letterSpacing: "-0.03em" }}>{titre}</div>
    </div>
  );
};
export const Reste: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(1400px 900px at 50% 0%, #fff 0%, ${C.fond} 65%)`, alignItems: "center", justifyContent: "center", gap: 70 }}>
    <Mots texte="Et tout le reste du bureau." taille={88} accent={["bureau"]} style={{ justifyContent: "center" }} />
    <div style={{ display: "flex", gap: 50 }}>
      <Vignette capture="mails" titre="Vos e-mails clients" debut={18} />
      <Vignette capture="agenda" titre="Les rendez-vous trouvés" debut={28} />
      <Vignette capture="factures" titre="Factures et impayés" debut={38} />
    </div>
  </AbsoluteFill>
);

// 8. Dans la poche
export const Poche: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(900px 700px at 70% 50%, #22345E 0%, ${C.nuit} 60%, ${C.nuit2} 100%)` }}>
      <div style={{ position: "absolute", left: 160, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
        <Mots texte="Tout votre bureau," taille={110} couleur="#fff" />
        <Mots texte="dans la poche." debut={14} taille={110} couleur={C.clair} />
      </div>
      <div style={{ position: "absolute", left: 1220, top: (1080 - 872) / 2, rotate: `${interpolate(f, [0, 150], [4, -2])}deg`,
        translate: `0 ${interpolate(f, [0, 30], [120, 0], { ...cl, easing: SORTIE })}px` }}>
        <Telephone capture="accueil-tel" />
      </div>
    </AbsoluteFill>
  );
};

// Version rythmée : une fonction = un titre + un zoom sur sa capture (~2 s)
type R = { x: number; y: number; w: number; h: number };
export const fonction = (n: number, titre: string, capture: "dictee" | "feuille" | "signature" | "chantier" | "accueil" | "agenda" | "mails" | "factures", de: R, a: R, calque?: React.FC) => {
  const F: React.FC = () => {
    const f = useCurrentFrame();
    const Calque = calque;
    return (
      <Plateau titre={<>
        <div style={{ fontFamily: POLICE, fontWeight: 800, fontSize: 30, color: C.bleu, opacity: interpolate(f, [0, 8], [0, 1], cl) }}>{String(n).padStart(2, "0")}<span style={{ color: "#B8C0D4" }}> / 09</span></div>
        <Mots texte={titre} taille={72} ecart={2} />
      </>}>
        <Camera capture={capture} largeur={W} hauteur={H} vues={[[0, de], [70, a]]}>{Calque && <Calque />}</Camera>
      </Plateau>
    );
  };
  return F;
};
export const MotsDictes: React.FC = () => {
  const f = useCurrentFrame();
  const t = zone("dictee", "txt"), mots = DICTEE.split(" ").slice(0, 14);
  return <div style={{ position: "absolute", left: t.x + 2, top: t.y + 2, width: t.w - 4, height: t.h - 4, background: "#fff", borderRadius: 14, padding: "14px 18px",
    fontFamily: POLICE, fontSize: 19, lineHeight: 1.5, color: C.nuit, fontWeight: 500 }}>{mots.slice(0, Math.floor(interpolate(f, [8, 55], [0, mots.length], cl))).join(" ")}</div>;
};
export const SigneSeul: React.FC = () => {
  const f = useCurrentFrame(), cv = zone("signature", "canvas");
  return <svg viewBox="0 0 350 125" style={{ position: "absolute", left: cv.x, top: cv.y, width: cv.w, height: cv.h }}>
    <path d={SIGNE} fill="none" stroke="#14213D" strokeWidth="3.2" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={interpolate(f, [10, 50], [1, 0], { ...cl, easing: DOUX })} />
  </svg>;
};

// 9. Fin
export const Fin: React.FC = () => {
  const f = useCurrentFrame();
  const l = interpolate(f, [0, 22], [0, 1], { ...cl, easing: SORTIE });
  return (
    <AbsoluteFill style={{ background: C.nuit, alignItems: "center", justifyContent: "center", gap: 34 }}>
      <Img src={staticFile("logo.svg")} style={{ width: 150, height: 150, opacity: l, scale: String(0.7 + 0.3 * l), borderRadius: 38, boxShadow: "0 0 0 2px #2A3550" }} />
      <Mots texte="Kadra" debut={10} taille={150} couleur="#fff" style={{ justifyContent: "center" }} />
      <Mots texte="Vous dictez. Kadra s’occupe du reste." debut={26} taille={48} poids={600} couleur={C.clair} ecart={2} style={{ justifyContent: "center", letterSpacing: "-0.01em" }} />
      <div style={{ marginTop: 30, opacity: interpolate(f, [60, 80], [0, 1], cl), fontFamily: POLICE, fontWeight: 700, fontSize: 30, color: "#fff",
        padding: "16px 34px", borderRadius: 999, background: C.bleu }}>Essai gratuit 14 jours</div>
    </AbsoluteFill>
  );
};

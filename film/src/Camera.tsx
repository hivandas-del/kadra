import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Capture, DOUX, Rect, Z, cl } from "./theme";

// Une capture dans une fenêtre, et une caméra qui glisse d'une zone à l'autre (en px de la capture).
// Les enfants sont posés en coordonnées de la capture : ils suivent la caméra.
export const Camera: React.FC<{ capture: Capture; vues: [number, Rect][]; largeur: number; hauteur: number; rayon?: number; fond?: string; children?: React.ReactNode }> = ({
  capture, vues, largeur, hauteur, rayon = 28, fond = "#fff", children,
}) => {
  const f = useCurrentFrame();
  const { w, h } = Z[capture];
  const im = vues.map(([t]) => t);
  const v = (k: keyof Rect) => (vues.length === 1 ? vues[0][1][k] : interpolate(f, im, vues.map(([, r]) => r[k]), { ...cl, easing: DOUX }));
  const r = { x: v("x"), y: v("y"), w: v("w"), h: v("h") };
  const k = Math.min(largeur / r.w, hauteur / r.h);
  return (
    <div style={{ width: largeur, height: hauteur, borderRadius: rayon, overflow: "hidden", position: "relative", background: fond,
      boxShadow: "0 2px 6px rgba(20,33,61,.08), 0 40px 80px -30px rgba(20,33,61,.45)" }}>
      <div style={{ position: "absolute", width: w, height: h, transformOrigin: "0 0",
        transform: `translate(${largeur / 2 - (r.x + r.w / 2) * k}px, ${hauteur / 2 - (r.y + r.h / 2) * k}px) scale(${k})` }}>
        <Img src={staticFile(`captures/${capture}.png`)} style={{ width: w, height: h, display: "block" }} />
        {children}
      </div>
    </div>
  );
};

// Cadre de téléphone autour d'une capture 390 × 844
export const Telephone: React.FC<{ capture: Capture; echelle?: number; children?: React.ReactNode }> = ({ capture, echelle = 1, children }) => (
  <div style={{ width: 390 + 28, height: 844 + 28, padding: 14, borderRadius: 64, background: "#0B1222", scale: String(echelle),
    boxShadow: "0 0 0 2px #2A3550 inset, 0 50px 100px -30px rgba(0,0,0,.55)" }}>
    <div style={{ width: 390, height: 844, borderRadius: 50, overflow: "hidden", position: "relative", background: "#fff" }}>
      {/* barre d'état : la capture commence sous l'encoche */}
      <div style={{ position: "absolute", top: 52, left: 0, width: 390, height: Z[capture].h }}>
        <Img src={staticFile(`captures/${capture}.png`)} style={{ width: 390, height: Z[capture].h, display: "block" }} />
        {children}
      </div>
      <div style={{ position: "absolute", inset: "0 0 auto 0", height: 52, background: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "6px 34px 0", fontFamily: "Manrope", fontWeight: 700, fontSize: 16, color: "#111" }}>
        <span>9:41</span><span style={{ letterSpacing: 2, fontSize: 13 }}>●●● 5G ▮</span>
      </div>
      <div style={{ position: "absolute", top: 12, left: 195 - 60, width: 120, height: 34, borderRadius: 20, background: "#0B1222" }} />
    </div>
  </div>
);

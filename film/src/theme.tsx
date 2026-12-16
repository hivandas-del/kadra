import { loadFont } from "@remotion/fonts";
import React from "react";
import { Easing, interpolate, staticFile, useCurrentFrame } from "remotion";
import zones from "../public/captures/zones.json";

// Charte Kadra « C1 Bleu nuit »
export const C = { nuit: "#14213D", nuit2: "#0C1529", bleu: "#2F5BEA", clair: "#A9C1FF", fond: "#ECEFF5", vert: "#1F9D55", gris: "#5B6478" };
export const POLICE = "Manrope";
loadFont({ family: POLICE, url: staticFile("fonts/manrope-latin.woff2"), weight: "200 800" });
loadFont({ family: POLICE, url: staticFile("fonts/manrope-latin-ext.woff2"), weight: "200 800" });

// Rien ne démarre ni ne s'arrête net
export const DOUX = Easing.bezier(0.65, 0, 0.35, 1);
export const SORTIE = Easing.bezier(0.16, 1, 0.3, 1);
export const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export type Rect = { x: number; y: number; w: number; h: number };
export type Capture = keyof typeof zones;
export const Z = zones as Record<Capture, { w: number; h: number; zones: Record<string, Rect | null> }>;
export const zone = (c: Capture, k: string): Rect => Z[c].zones[k] as Rect;
export const marge = (r: Rect, m: number): Rect => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });

// Mots qui montent un à un, du flou au net
export const Mots: React.FC<{ texte: string; debut?: number; taille?: number; couleur?: string; accent?: string[]; couleurAccent?: string; poids?: number; ecart?: number; style?: React.CSSProperties }> = ({
  texte, debut = 0, taille = 96, couleur = C.nuit, accent = [], couleurAccent = C.bleu, poids = 800, ecart = 3, style,
}) => {
  const f = useCurrentFrame();
  return (
    <div style={{ fontFamily: POLICE, fontWeight: poids, fontSize: taille, lineHeight: 1.08, letterSpacing: "-0.035em", color: couleur, display: "flex", flexWrap: "wrap", columnGap: "0.25em", ...style }}>
      {texte.split(" ").map((m, i) => {
        const t = f - debut - i * ecart;
        return (
          <span key={i} style={{
            display: "inline-block",
            color: accent.includes(m.replace(/[.,?!]/g, "")) ? couleurAccent : undefined,
            opacity: interpolate(t, [0, 12], [0, 1], cl),
            translate: `0 ${interpolate(t, [0, 18], [0.45, 0], { ...cl, easing: SORTIE })}em`,
            filter: `blur(${interpolate(t, [0, 14], [10, 0], cl)}px)`,
          }}>{m}</span>
        );
      })}
    </div>
  );
};

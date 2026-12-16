import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import React from "react";
import { Sequence, interpolate, staticFile } from "remotion";
import { Accroche, Argent, Devis, Dictee, Fin, MotsDictes, NOTIFS, Poche, Promesse, Reste, Signature, SigneSeul, fonction } from "./Scenes";
import { cl, zone } from "./theme";
import VOIX from "../public/voix/voix.json";

// Un film = scènes [composant, durée en images, transition d'entrée] + sons [scène, image dans la scène, son, volume] + musique
type Scene = [React.FC, number, ("fondu" | "glisse" | "monte")?];
type Son = [number, number, string, number];
const FONDU = 15;
const duree = (s: Scene[]) => s.reduce((t, [, d]) => t + d, 0) - FONDU * (s.length - 1);
const debut = (s: Scene[], i: number) => s.slice(0, i).reduce((t, [, d]) => t + d - FONDU, 0);
const PRES = { fondu: fade(), glisse: slide({ direction: "from-right" }), monte: slide({ direction: "from-bottom" }) };

type Voix = { scene: number; debut: number; duree: number; fichier: string };
const Montage: React.FC<{ scenes: Scene[]; sons: Son[]; musique: number; voix?: Voix[] }> = ({ scenes, sons, musique, voix = [] }) => {
  const D = duree(scenes);
  const parle = voix.map(v => { const a = debut(scenes, v.scene) + v.debut; return [a, a + Math.ceil(v.duree * 30)]; });
  // la musique baisse de 65 % pendant la voix, en douceur
  const baisse = (f: number) => Math.max(0, ...parle.map(([a, b]) => interpolate(f, [a - 8, a, b, b + 14], [0, 1, 1, 0], cl)));
  return (
    <>
      <TransitionSeries>
        {scenes.map(([S, d, tr = "fondu"], i) => (
          <React.Fragment key={i}>
            {i > 0 && <TransitionSeries.Transition presentation={PRES[tr]} timing={linearTiming({ durationInFrames: FONDU })} />}
            <TransitionSeries.Sequence durationInFrames={d}><S /></TransitionSeries.Sequence>
          </React.Fragment>
        ))}
      </TransitionSeries>
      {/* « Minimal Inspiration », PaulYudin, Pixabay (licence Pixabay : libre, sans mention obligatoire) */}
      <Audio src={staticFile("musique.mp3")} volume={f => interpolate(f, [0, 20, D - 70, D], [0, musique, musique, 0], cl) * (1 - 0.65 * baisse(f))} />
      {voix.map((v, i) => (
        <Sequence key={"v" + i} from={debut(scenes, v.scene) + v.debut} layout="none"><Audio src={staticFile(v.fichier)} volume={1} /></Sequence>
      ))}
      {sons.map(([s, t, n, v], i) => (
        <Sequence key={i} from={debut(scenes, s) + t} layout="none"><Audio src={`https://remotion.media/${n}.wav`} volume={v} /></Sequence>
      ))}
    </>
  );
};

// Version 1 : l'histoire d'un devis (≈ 50 s)
const HISTOIRE: Scene[] = [[Accroche, 175], [Promesse, 105], [Dictee, 190, "monte"], [Devis, 215], [Signature, 240], [Argent, 240], [Reste, 180], [Poche, 140], [Fin, 180]];
// accroche : un « ding » par notification (de plus en plus serrés), puis le balai
const SONS1: Son[] = [...NOTIFS.map(([t], i): Son => [0, t, i < 4 ? "ding" : "switch", i < 4 ? 0.16 : 0.22]), [0, 136, "whoosh", 0.45], [1, 26, "switch", 0.5], [2, 0, "whoosh", 0.35], [3, 0, "page-turn", 0.4], [4, 0, "whoosh", 0.3],
  [4, 128, "mouse-click", 0.6], [4, 150, "ding", 0.45], [5, 0, "whoosh", 0.3], [6, 0, "whoosh", 0.3], [8, 0, "whoosh", 0.3]];
export const Histoire: React.FC = () => <Montage scenes={HISTOIRE} sons={SONS1} musique={0.45} voix={VOIX} />;
export const DUREE_HISTOIRE = duree(HISTOIRE);

// Version 2 : rythmée, les 9 fonctions qui comptent (≈ 33 s)
const tt = zone("feuille", "totaux"), sg = zone("signature", "canvas");
const FONCTIONS: Scene[] = [
  [fonction(1, "Le devis se dicte.", "dictee", { x: 400, y: 100, w: 880, h: 550 }, { x: 470, y: 150, w: 760, h: 475 }, MotsDictes), 78],
  [fonction(2, "Vos prix, votre mise en page.", "feuille", { x: 300, y: 380, w: 860, h: 538 }, { x: tt.x + tt.w + 40 - 760, y: tt.y + 80 - 475, w: 760, h: 475 }), 78],
  [fonction(3, "Le client signe en ligne.", "signature", { x: 0, y: sg.y - 150, w: 390, h: 244 }, { x: 10, y: sg.y - 90, w: 370, h: 231 }, SigneSeul), 78],
  [fonction(4, "Le chantier se crée seul.", "chantier", { x: 288, y: 150, w: 1150, h: 719 }, { x: 288, y: 230, w: 900, h: 562 }), 72],
  [fonction(5, "Acompte et factures en un clic.", "chantier", { x: 288, y: 520, w: 610, h: 381 }, { x: 300, y: 580, w: 510, h: 319 }), 78],
  [fonction(6, "Les relances partent seules.", "accueil", { x: 600, y: 420, w: 640, h: 400 }, { x: 630, y: 520, w: 480, h: 300 }), 72],
  [fonction(7, "Les rendez-vous trouvés pour vous.", "agenda", { x: 760, y: 260, w: 680, h: 425 }, { x: 860, y: 300, w: 580, h: 362 }), 78],
  [fonction(8, "Vos e-mails, rangés par client.", "mails", { x: 288, y: 0, w: 1152, h: 720 }, { x: 420, y: 70, w: 940, h: 587 }), 72],
  [fonction(9, "Les fichiers du comptable, prêts.", "factures", { x: 288, y: 0, w: 1152, h: 720 }, { x: 288, y: 20, w: 880, h: 550 }), 72],
];
const RYTHME: Scene[] = [[Accroche, 130], [Promesse, 80], ...FONCTIONS.map(([S, d], i): Scene => [S, d, i === 0 ? "monte" : "glisse"]), [Poche, 110], [Fin, 150]];
const SONS2: Son[] = [[1, 26, "switch", 0.5], ...FONCTIONS.map((_, i): Son => [i + 2, 0, "whoosh", 0.22]), [4, 40, "ding", 0.4], [11, 0, "whoosh", 0.3]];
export const Rythme: React.FC = () => <Montage scenes={RYTHME} sons={SONS2} musique={0.5} />;
export const DUREE_RYTHME = duree(RYTHME);

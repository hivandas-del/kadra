// Voix off du film : une phrase par scène, voix Rémi (edge-tts, Microsoft), écrite dans public/voix/ + voix.json (scène, décalage, durée).
// node film/voix.mjs  (depuis la racine) ; à refaire si un texte change. Avec un vrai enregistrement d'Hivan, remplacer les mp3 du même nom.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const VOIX = 'fr-FR-RemyMultilingualNeural', DIR = 'film/public/voix';
// [scène du film « histoire », image où la phrase commence dans la scène, texte]
const PHRASES = [
  [0, 12, 'Le chantier est fini. Et le bureau, lui… commence.'],
  [1, 14, 'Et si vous n’aviez qu’à parler ?'],
  [2, 20, 'Vous décrivez les travaux, comme à un collègue.'],
  [3, 18, 'Kadra rédige le devis : les lignes, vos prix, la TVA.'],
  [4, 40, 'Le client signe sur son téléphone. Le chantier se crée, l’acompte est prêt.'],
  [5, 20, 'Et les relances partent toutes seules.'],
  [6, 18, 'Vos e-mails, vos rendez-vous, vos factures : tout est au même endroit.'],
  [7, 14, 'Dans votre poche.'],
  [8, 22, 'Kadra. Vous dictez… Kadra s’occupe du reste.'],
];
fs.mkdirSync(DIR, { recursive: true });
const sortie = PHRASES.map(([scene, debut, texte], i) => {
  const fichier = `${DIR}/${String(i + 1).padStart(2, '0')}.mp3`;
  execFileSync('python', ['-m', 'edge_tts', '-v', VOIX, '--rate=-6%', '--pitch=-2Hz', '-t', texte, '--write-media', fichier]);
  const duree = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', fichier]).toString().trim();
  console.log(fichier, duree.toFixed(2) + ' s', texte);
  return { scene, debut, duree, fichier: fichier.replace('film/public/', '') };
});
fs.writeFileSync(`${DIR}/voix.json`, JSON.stringify(sortie, null, 1));

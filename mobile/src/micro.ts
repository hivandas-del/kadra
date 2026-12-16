// Micro du téléphone : le texte dit s'ajoute à la suite. Plusieurs écrans peuvent l'utiliser :
// seul celui qui a lancé l'écoute reçoit les mots (les écrans restent montés derrière).
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useRef, useState } from 'react';

let actif = 0, n = 0;

export function useMicro(langue = 'fr-FR', onPhrase?: (texte: string) => void) {
  const id = useRef(++n).current;
  const [texte, setTexteBrut] = useState('');
  const [enCours, setEnCours] = useState(''); // phrase pas encore finie
  const [ecoute, setEcoute] = useState(false);
  const [erreur, setErreur] = useState('');
  const base = useRef('');
  const setTexte = (t: string) => { base.current = t; setTexteBrut(t); };

  useSpeechRecognitionEvent('start', () => actif === id && setEcoute(true));
  useSpeechRecognitionEvent('end', () => { if (actif !== id) return; setEcoute(false); setEnCours(''); actif = 0; });
  useSpeechRecognitionEvent('result', e => {
    if (actif !== id) return;
    const t = e.results[0]?.transcript ?? '';
    if (e.isFinal) { setTexte([base.current, t].filter(Boolean).join(' ')); setEnCours(''); onPhrase?.(base.current); }
    else setEnCours(t);
  });
  useSpeechRecognitionEvent('error', e => { if (actif === id && !['no-speech', 'aborted', 'speech-timeout'].includes(e.error)) setErreur(`Micro : ${e.message}`); });

  const arreter = () => { if (actif === id) ExpoSpeechRecognitionModule.stop(); };
  const ecouter = async (lang = langue) => { // lang : autre langue choisie juste avant (l'état n'est pas encore à jour)
    setErreur('');
    const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!p.granted) return setErreur('Autorisez le micro dans les réglages du téléphone.');
    if (actif) ExpoSpeechRecognitionModule.abort();
    actif = id;
    ExpoSpeechRecognitionModule.start({ lang, interimResults: true, continuous: true });
  };
  return { texte, setTexte, enCours, ecoute, erreur, ecouter, arreter, basculer: () => (ecoute ? arreter() : ecouter(langue)) };
}

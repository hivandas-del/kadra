// Accueil de l'appli avant connexion : photo de chantier + feuille blanche (connexion, création du compte, mot de passe oublié).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, ImageBackground, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, connexion, inscription } from '../src/api';
import { Bouton, C, Champ, F, Ic, T, feuille } from '../src/theme';
import { ecranPret } from '../src/ui';
import { legal } from '../src/useApi';

type Mode = 'connexion' | 'inscription' | 'oubli';
const TITRES: Record<Mode, [string, string]> = {
  connexion: ['Bon retour', 'Connectez-vous pour retrouver vos devis.'],
  inscription: ['Créer mon entreprise', '14 jours offerts, sans carte bancaire.'],
  oubli: ['Mot de passe oublié', 'Recevez un lien par e-mail pour en choisir un nouveau.'],
};

export default function Login() {
  const { top: haut, bottom: bas } = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('connexion');
  const [clavier, setClavier] = useState(false); // clavier ouvert : la photo se replie, le formulaire reste visible
  useEffect(ecranPret, []); // fin du logo d'ouverture
  useEffect(() => { const a = Keyboard.addListener('keyboardDidShow', () => setClavier(true)), b = Keyboard.addListener('keyboardDidHide', () => setClavier(false)); return () => { a.remove(); b.remove(); }; }, []);
  const [f, setF] = useState({ email: '', mdp: '', entreprise: '', nom: '' });
  const [accepte, setAccepte] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoye, setEnvoye] = useState(false);
  const [charge, setCharge] = useState(false);
  const champ = (k: keyof typeof f) => ({ value: f[k], onChangeText: (v: string) => setF({ ...f, [k]: v }) });
  const aller = (m: Mode) => { setMode(m); setErreur(''); setEnvoye(false); };

  const valider = async () => {
    setErreur('');
    if (mode === 'inscription' && !accepte) return setErreur('Cochez la case pour accepter les conditions.');
    setCharge(true);
    try {
      if (mode === 'connexion') await connexion(f.email.trim(), f.mdp);
      else if (mode === 'inscription') await inscription({ entreprise: f.entreprise, nom: f.nom, email: f.email.trim(), password: f.mdp });
      else { await api('auth/oubli', { email: f.email.trim() }); setEnvoye(true); return; }
      router.replace('/');
    } catch (e: any) { setErreur(e.message); }
    finally { setCharge(false); }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.nuit }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
        <ImageBackground source={require('../assets/chantier.jpg')} style={[st.photo, { paddingTop: haut + 18 }, clavier && { height: haut + 50 }]}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,13,16,.5)' }]} />
          {!clavier && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Image source={require('../assets/logo.png')} style={{ width: 40, height: 40, borderRadius: 11 }} />
            <T x s={22} c="#fff">Kadra</T>
          </View>}
          {mode === 'connexion' && !clavier && (
            <View style={{ marginTop: 'auto' }}>
              <T x s={30} c="#fff" style={{ lineHeight: 36 }}>Dictez le devis{'\n'}sur le chantier.</T>
              <T s={16} c="rgba(255,255,255,.82)" style={{ marginTop: 8 }}>Kadra s’occupe du reste : factures, relances, rendez-vous.</T>
            </View>
          )}
        </ImageBackground>

        <View style={[st.feuille, { paddingBottom: bas + 24 }]}>
          {mode !== 'connexion' && (
            <Pressable onPress={() => aller('connexion')} hitSlop={12} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 14 }}>
              <Ic n="arrow_back" s={18} c={C.bleu} /><T g c={C.bleu}>Connexion</T>
            </Pressable>
          )}
          <T x s={28}>{TITRES[mode][0]}</T>
          <T c={C.gris} style={{ marginTop: 4, marginBottom: 22 }}>{TITRES[mode][1]}</T>

          {envoye ? (
            <View style={st.ok}>
              <Ic n="mail" s={26} c={C.vert} />
              <T style={{ flex: 1 }}>Si un compte existe pour <T g>{f.email.trim()}</T>, un e-mail vient de partir avec un lien valable 1 heure. Ouvrez-le pour choisir un nouveau mot de passe, puis revenez ici.</T>
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              {mode === 'inscription' && <>
                <Champ label="Nom de l’entreprise" placeholder="Ex. : Martin Rénovation" autoCapitalize="words" {...champ('entreprise')} />
                <Champ label="Votre nom" placeholder="Prénom Nom" autoCapitalize="words" autoComplete="name" {...champ('nom')} />
              </>}
              <Champ label="E-mail" placeholder="vous@exemple.fr" autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" {...champ('email')}
                onSubmitEditing={mode === 'oubli' ? valider : undefined} />
              {mode !== 'oubli' && (
                <Champ label={mode === 'inscription' ? 'Mot de passe (8 caractères au moins)' : 'Mot de passe'} mdp autoComplete={mode === 'inscription' ? 'new-password' : 'password'}
                  textContentType={mode === 'inscription' ? 'newPassword' : 'password'} {...champ('mdp')} onSubmitEditing={valider} />
              )}
              {mode === 'connexion' && (
                <Pressable onPress={() => aller('oubli')} hitSlop={8} style={{ alignSelf: 'flex-end', marginTop: -4 }}><T g s={14} c={C.bleu}>Mot de passe oublié ?</T></Pressable>
              )}
              {mode === 'inscription' && (
                <Pressable onPress={() => setAccepte(!accepte)} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }} accessibilityRole="checkbox" accessibilityState={{ checked: accepte }}>
                  <View style={[st.case, accepte && { backgroundColor: C.bleu, borderColor: C.bleu }]}>{accepte && <Ic n="check" s={16} c={C.encre} />}</View>
                  <Text style={[st.petit, { flex: 1 }]}>J’accepte les <Text style={st.lien} onPress={() => legal('cgu')}>conditions d’utilisation</Text> et la <Text style={st.lien} onPress={() => legal('confidentialite')}>politique de confidentialité</Text>.</Text>
                </Pressable>
              )}
              {!!erreur && <View style={st.err}><Ic n="warning" s={18} c={C.rouge} /><T c={C.rouge} style={{ flex: 1 }}>{erreur}</T></View>}
              <Bouton titre={mode === 'connexion' ? 'Se connecter' : mode === 'inscription' ? 'Créer mon compte' : 'Recevoir le lien'} onPress={valider} charge={charge} style={{ marginTop: 4 }} />
            </View>
          )}

          {mode === 'connexion' && (
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 22 }}>
              <T c={C.gris}>Nouveau sur Kadra ?</T>
              <Pressable onPress={() => aller('inscription')} hitSlop={8}><T g c={C.bleu}>Créer mon entreprise</T></Pressable>
            </View>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16, rowGap: 6, marginTop: 'auto', paddingTop: 28 }}>
            {[['confidentialite', 'Confidentialité'], ['cgu', 'Conditions'], ['mentions', 'Mentions légales']].map(([a, l]) => (
              <Pressable key={a} onPress={() => legal(a)} hitSlop={8}><T s={13} c={C.gris} style={{ textDecorationLine: 'underline' }}>{l}</T></Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const st = feuille(() => StyleSheet.create({
  photo: { height: 330, paddingHorizontal: 24, paddingBottom: 52 },
  feuille: { flex: 1, backgroundColor: C.carte, borderTopLeftRadius: 20, borderTopRightRadius: 20, marginTop: -20, padding: 24, paddingBottom: 34 },
  case: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: C.sombre ? C.gris : '#BDBBB4', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  err: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.sombre ? '#3A1F1B' : '#F7E4DF', borderRadius: 12, padding: 12 },
  petit: { fontFamily: F.r, fontSize: 14, color: C.gris, lineHeight: 20 },
  lien: { fontFamily: F.g, color: C.bleu },
  ok: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: C.sombre ? '#1A2E22' : '#E3EFE6', borderRadius: 12, padding: 16 },
}));

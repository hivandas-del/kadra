import { Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold, useFonts } from '@expo-google-fonts/manrope';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet } from 'react-native';
import { lireJeton } from '../src/api';
import { C, F, theme } from '../src/theme';
import { anime, ouverture } from '../src/ui';

SplashScreen.preventAutoHideAsync();

// Ouverture : le logo de l'écran de démarrage (même fond, même taille) rétrécit et s'éteint, le voile fond, puis l'accueil arrive en cascade (Monte attend).
function Ouverture({ fini }: { fini: () => void }) {
  const logo = useRef(new Animated.Value(1)).current, voile = useRef(new Animated.Value(1)).current;
  const [pretEcran] = useState(() => ouverture.commencer()); // pendant le rendu : avant que les Monte de l'écran lancent leur effet
  const cacher = () => { SplashScreen.hideAsync().catch(() => {}); }; // écran de démarrage retiré une fois le logo dessiné dessous : pas d'image vide entre les deux
  useEffect(() => { const id = setTimeout(cacher, 600); return () => clearTimeout(id); }, []);
  useEffect(() => {
    const t = (v: Animated.Value, duration: number, delay = 0) => Animated.timing(v, { toValue: 0, duration, delay, easing: Easing.in(Easing.quad), useNativeDriver: true });
    // ponytail: 1,5 s au plus d'attente si l'écran ne prévient pas (réseau lent, écran sans ecranPret)
    Promise.race([pretEcran, new Promise(r => setTimeout(r, 1500))]).then(() => setTimeout(() => {
      Animated.parallel([t(logo, 280), t(voile, 360, 150)]).start(fini);
      setTimeout(ouverture.finir, 200); // les cases arrivent pendant que le voile fond
    }, 120)); // une image de plus pour que l'écran soit posé dessous
  }, []);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#F3F2EE', alignItems: 'center', justifyContent: 'center', opacity: voile }]}>
      <Animated.View style={{ opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
        <Image source={require('../assets/splash-icon.png')} style={{ width: 120, height: 120 }} fadeDuration={0} onLoad={cacher} />
      </Animated.View>
    </Animated.View>
  );
}

export default function Racine() {
  const [polices] = useFonts({ Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold });
  const [pret, setPret] = useState(false);
  const [ouvre, setOuvre] = useState(true);
  const [teinte, setTeinte] = useState(0); // clair ↔ sombre : l'appli entière est redessinée aux nouvelles couleurs
  useEffect(() => theme.ecouter(() => setTeinte(t => t + 1)), []);
  useEffect(() => { lireJeton().finally(() => setPret(true)); }, []);
  useEffect(() => { if (polices && pret && !anime()) SplashScreen.hideAsync(); }, [polices, pret]); // avec l'ouverture, c'est elle qui le retire
  if (!polices || !pret) return null;
  return (
    <>
      <StatusBar style={C.sombre ? 'light' : 'dark'} />
      <Stack key={teinte} screenOptions={{ headerTintColor: C.texte, headerTitleStyle: { fontFamily: F.g }, contentStyle: { backgroundColor: C.fond }, headerShadowVisible: false, headerStyle: { backgroundColor: C.fond } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="doc/[id]" options={{ title: '' }} />
        <Stack.Screen name="dicter" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="devis-voix" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="notes" options={{ title: 'Notes de chantier' }} />
        <Stack.Screen name="web" options={{ title: '' }} />
        <Stack.Screen name="mails" options={{ title: 'E-mails' }} />
        <Stack.Screen name="mail/[id]" options={{ title: '' }} />
      </Stack>
      {ouvre && anime() && <Ouverture fini={() => setOuvre(false)} />}
    </>
  );
}

// Tout le reste de Kadra (clients, agenda, paramètres…) et les pages légales : le site, ouvert dans l'appli avec la même session.
import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { API, jetonBrut } from '../src/api';
import { C } from '../src/theme';

export default function Web() {
  const { p = '/', titre = 'Kadra' } = useLocalSearchParams<{ p: string; titre: string }>();
  const j = jetonBrut();
  // ponytail: jeton posé en cookie lisible par la page (le site ne connaît que le cookie sid) ; c'est notre propre site, dans notre WebView.
  const cookie = j ? `document.cookie="sid=${j}; path=/; SameSite=Lax";` : '';
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Stack.Screen options={{ title: String(titre) }} />
      <WebView source={{ uri: API + p }} injectedJavaScriptBeforeContentLoaded={`${cookie}true;`} startInLoadingState
        renderLoading={() => <ActivityIndicator style={{ position: 'absolute', top: 40, alignSelf: 'center' }} color={C.bleu} />}
        setSupportMultipleWindows={false} allowsBackForwardNavigationGestures />
    </View>
  );
}

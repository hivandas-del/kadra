// La vraie feuille du devis / de la facture (même rendu que le PDF) : posée en largeur A4 puis rétrécie à la largeur du téléphone.
// Toucher une ligne → onLigne(rang dans data.lignes) ; toucher ailleurs → onEntete (client, objet…).
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { API } from './api';
import { C } from './theme';

const AJOUT = `<meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{background:#fff}body{width:210mm!important;max-width:none!important;margin:0!important}[data-l]{transition:background .25s}.kd-touche,.kd-touche td{background:#E8EEFD!important}
.kd-neuf td{animation:kdNeuf 1.2s ease}@keyframes kdNeuf{from{background:#DDE6FD}}</style>
<script>
function kdZoom(){document.body.style.zoom=Math.min(1,innerWidth/794)}
addEventListener('load',kdZoom);addEventListener('resize',kdZoom);
document.addEventListener('click',function(e){if(!window.kdTouche)return;var tr=e.target.closest('[data-l]');
 if(tr){tr.classList.add('kd-touche');setTimeout(function(){tr.classList.remove('kd-touche')},600)}
 window.ReactNativeWebView.postMessage(JSON.stringify(tr?{l:+tr.dataset.l}:{entete:1}))});
</script>`;
const prep = (html: string) => (/<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + AJOUT) : AJOUT + html);

export default function Feuille({ html, onLigne, onEntete, suivre, style }: { html?: string; onLigne?: (i: number) => void; onEntete?: () => void; suivre?: boolean; style?: any }) {
  const wv = useRef<any>(null);
  const premier = useRef<string | undefined>(undefined);
  const dernier = useRef<string | undefined>(undefined);
  if (premier.current === undefined && html) premier.current = dernier.current = html;
  const touche = !!(onLigne || onEntete);
  // Mises à jour (dictée en direct, ligne modifiée) : la page est réécrite sur place, sans clignoter ni perdre la position.
  useEffect(() => {
    if (!html || html === dernier.current) return;
    dernier.current = html;
    const y = suivre ? 'var r=document.querySelectorAll("[data-l]");var d=r[r.length-1];if(d){d.classList.add("kd-neuf");d.scrollIntoView({block:"center"})}' : 'scrollTo(0,y)';
    wv.current?.injectJavaScript(`(function(){var y=scrollY;document.open();document.write(${JSON.stringify(prep(html))});document.close();setTimeout(function(){kdZoom();window.kdTouche=${touche};${y}},30)})();true;`);
  }, [html]);
  return (
    <View style={[{ flex: 1, backgroundColor: C.carte, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.trait }, style]}>
      {!!premier.current && (
        <WebView ref={wv} originWhitelist={['*']} source={{ html: prep(premier.current), baseUrl: API }} style={{ backgroundColor: C.carte }} textZoom={100}
          injectedJavaScript={`window.kdTouche=${touche};kdZoom();true;`} setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(r: any) => r.url.startsWith('about:') || r.url.startsWith('data:') || r.url.replace(/\/$/, '') === API}
          onMessage={(e: any) => { const m = JSON.parse(e.nativeEvent.data); if ('l' in m) onLigne?.(m.l); else onEntete?.(); }} />
      )}
    </View>
  );
}

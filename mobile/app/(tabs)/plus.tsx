// « Plus » : en haut la carte de visite de l'entreprise (vrai logo, coordonnées, 3 chiffres vivants), puis chaque écran
// avec une phrase vivante tirée des vraies données (« Demain 9 h · Mme Lambert », « Roche à 65 % · 2 en cours »).
// Direction (passe Unslop du 2026-12-16) : icônes grises, le bleu seulement sur ce qui compte, la richesse dans la carte de visite.
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, DeviceEventEmitter, Image, Pressable, RefreshControl, ScrollView, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../src/api';
import { C, Ic, Icone, T, theme } from '../../src/theme';
import { anime, Bloc, Monte, Rang, SoleilLune, Tiroir, vibre } from '../../src/ui';
import { useApi } from '../../src/useApi';

const eur = (n: number) => `${Math.round(n || 0).toLocaleString('fr-FR')} €`;
const NUM = { fontVariant: ['tabular-nums'] as any };
const jourISO = (k = 0) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString('sv-SE'); };
function quand(debut: string) {
  const j = debut.slice(0, 10), h = debut.includes('T') ? ' ' + debut.slice(11, 16).replace(':', ' h ').replace(/ h 00$/, ' h') : '';
  if (j === jourISO()) return 'Aujourd’hui' + h;
  if (j === jourISO(1)) return 'Demain' + h;
  return new Date(j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }).replace(/^./, c => c.toUpperCase()) + h;
}
// Langues du micro (mêmes que le site)
const LANGS: [string, string][] = [['fr-FR', 'Français'], ['pt-PT', 'Português'], ['pt-BR', 'Português (Brasil)'], ['es-ES', 'Español'], ['it-IT', 'Italiano'],
  ['ar-MA', 'العربية (المغرب)'], ['ar-DZ', 'العربية (الجزائر)'], ['ar-TN', 'العربية (تونس)'], ['tr-TR', 'Türkçe'], ['ro-RO', 'Română'], ['pl-PL', 'Polski'],
  ['en-GB', 'English'], ['de-DE', 'Deutsch'], ['nl-NL', 'Nederlands'], ['uk-UA', 'Українська'], ['ru-RU', 'Русский'], ['bg-BG', 'Български'],
  ['sr-RS', 'Srpski'], ['hr-HR', 'Hrvatski'], ['sq-AL', 'Shqip'], ['zh-CN', '中文'], ['vi-VN', 'Tiếng Việt'], ['ta-IN', 'தமிழ்']];
const nomLangue = (l?: string) => LANGS.find(x => x[0] === l)?.[1] || l || '';
const court = (s = '', n = 60) => (s = s.replace(/\s+/g, ' ').trim()).length > n ? s.slice(0, n - 1) + '…' : s;

export default function Plus() {
  const dash = useApi<any>('dashboard'), reg = useApi<any>('settings');
  const clients = useApi<any[]>('clients'), depenses = useApi<any[]>('depenses'), notes = useApi<any[]>('notes'), cat = useApi<any[]>('catalog');
  const d = dash.data, s = reg.data;
  const me = useApi<any>('me');
  const relire = () => [dash, reg, clients, depenses, notes, cat, me].forEach(x => x.relire());
  const [nuitVue, setNuitVue] = useState(C.sombre);
  const [langue2, setLangue2] = useState<string | null>(null); // tiroir ouvert = choix en cours ('' = aucune)
  const [occupe, setOccupe] = useState(false);
  const l1 = me.data?.user?.langue || 'fr-FR', l2 = me.data?.user?.langue2;
  const garderLangue = async () => {
    setOccupe(true);
    try { await api('me/langue', { langue: l1, langue2: langue2 || '' }, 'PUT'); setLangue2(null); me.relire(); DeviceEventEmitter.emit('kadra:me'); }
    catch (e: any) { Alert.alert('Pas enregistré', e.message); } finally { setOccupe(false); }
  };

  const rdv = d?.rdv?.[0], arrets = (d?.rdv || []).filter((r: any) => r.debut?.startsWith(jourISO())).length;
  const enCours = (d?.chantiers || []).filter((c: any) => c.statut === 'en_cours').sort((a: any, b: any) => (b.avancement || 0) - (a.avancement || 0));
  const mail = d?.mails?.[0], nonLus = d?.non_lus || 0;
  const mois = jourISO().slice(0, 7), an = mois.slice(0, 4);
  const depMois = (depenses.data || []).filter(x => x.date?.startsWith(mois)).reduce((t, x) => t + (x.ttc || 0), 0);
  const caHT = (d?.ca || []).filter((f: any) => f[0]?.startsWith(an)).reduce((t: number, f: any) => t + (f[1] || 0), 0);
  const nbCli = clients.data?.length;
  const adresse = (s?.adresse || '').split('\n').map((l: string) => l.trim()).filter(Boolean).join(', ');

  const LIGNES: [string, [Icone, string, string, string | undefined, string?][]][] = [
    ['Au quotidien', [
      ['calendar_month', 'Agenda', '/agenda', rdv ? `${quand(rdv.debut)} · ${rdv.client_nom || rdv.titre}` : 'Aucun rendez-vous cette semaine'],
      ['place', 'Carte des visites', '/carte', arrets ? `${arrets} arrêt${arrets > 1 ? 's' : ''} aujourd’hui` : 'Rien de prévu aujourd’hui'],
      ['mail', 'E-mails', '/mails', mail ? `${mail.client_nom || mail.de} : ${mail.sujet}` : 'Tout est lu', nonLus ? String(nonLus) : undefined],
      ['sticky_note_2', 'Notes de chantier', '/notes', notes.data?.[0] ? `« ${court(notes.data[0].texte, 48)} »` : 'Dictez ce que vous voyez sur place'],
    ]],
    ['Clients et chantiers', [
      ['groups', 'Clients', '/clients', nbCli != null ? `${nbCli} client${nbCli > 1 ? 's' : ''}${clients.data?.[0] ? ` · dernier : ${clients.data[0].nom}` : ''}` : undefined],
      ['construction', 'Chantiers', '/chantiers', enCours[0] ? `${court(enCours[0].nom, 30)} à ${enCours[0].avancement || 0} % · ${enCours.length} en cours` : 'Aucun chantier en cours'],
    ]],
    ['Argent', [
      ['shopping_cart', 'Dépenses', '/depenses', depenses.data ? `${eur(depMois)} ce mois-ci` : undefined],
      ['bar_chart', 'Analyse', '/analyse', d ? `${eur(caHT)} HT facturés en ${an}` : undefined],
      ['inventory_2', 'Catalogue', '/catalogue', cat.data ? `${cat.data.length} prestation${cat.data.length > 1 ? 's' : ''} avec leur prix` : undefined],
    ]],
  ];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.fond }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 16 }}
        refreshControl={<RefreshControl refreshing={!!dash.charge} onRefresh={relire} colors={[C.bleu]} tintColor={C.bleu} progressBackgroundColor={C.carte} />}>
        <T x s={32} style={{ letterSpacing: -1, marginTop: 8 }}>Plus</T>

        {/* Carte de visite : le seul endroit riche de la page */}
        <Monte>
          <Pressable onPress={() => router.push('/entreprise')} accessibilityLabel="Mon entreprise et mon compte"
            style={({ pressed }) => [{ backgroundColor: C.nuit, borderRadius: 18, padding: 20, gap: 18, overflow: 'hidden' }, pressed && { transform: [{ scale: 0.985 }] }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              {s?.logo
                ? <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: '#fff', padding: 6 }}><Image source={{ uri: s.logo }} style={{ flex: 1 }} resizeMode="contain" /></View>
                : <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><T x s={24} c="#14213D">{(s?.nom || 'K').replace(/^(SARL|SAS|SASU|EURL|SCI|EI)\s+/i, '')[0]?.toUpperCase()}</T></View>}
              <View style={{ flex: 1, gap: 2 }}>
                <T x s={19} c="#fff" lignes={1}>{s?.nom || 'Mon entreprise'}</T>
                {!!adresse && <T s={13} c="rgba(255,255,255,0.7)" lignes={2}>{adresse}</T>}
              </View>
              {/* Envoyer ses coordonnées à un client ou un fournisseur (SMS, WhatsApp, e-mail) */}
              <Pressable hitSlop={10} accessibilityLabel="Partager mes coordonnées" style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => { vibre(); Share.share({ message: [s?.nom, adresse, s?.tel, s?.email, s?.site, s?.siret && `SIRET ${s.siret}`].filter(Boolean).join('\n') }); }}>
                <Ic n="share" s={17} c="#fff" />
              </Pressable>
            </View>
            {(!!s?.siret || !!s?.tel) && (
              <View style={{ flexDirection: 'row', gap: 16 }}>
                {!!s?.siret && <T s={12} c="rgba(255,255,255,0.55)" style={NUM}>SIRET {s.siret}</T>}
                {!!s?.tel && <T s={12} c="rgba(255,255,255,0.55)" style={NUM}>{s.tel}</T>}
              </View>
            )}
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.1)' }} />
            <View style={{ flexDirection: 'row' }}>
              {[
                [eur(d?.a_encaisser), !(d?.en_retard > 0) ? 'à encaisser' : d.en_retard >= d.a_encaisser - 1 ? 'à encaisser, tout en retard' : `à encaisser, dont ${eur(d.en_retard)} en retard`],
                [String(d?.a_venir?.nb ?? '–'), 'chantiers ouverts'],
                [String(d?.devis_attente?.nb ?? '–'), 'devis sans réponse'],
              ].map(([v, l], i) => (
                <View key={i} style={{ flex: i === 0 ? 1.5 : 1, gap: 2, paddingLeft: i ? 12 : 0, borderLeftWidth: i ? 1 : 0, borderLeftColor: 'rgba(255,255,255,0.1)' }}>
                  <T x s={i === 0 ? 22 : 20} c="#fff" style={NUM} lignes={1}>{d ? v : '–'}</T>
                  <T s={12} c="rgba(255,255,255,0.6)" lignes={2}>{l}</T>
                </View>
              ))}
            </View>
          </Pressable>
        </Monte>

        {LIGNES.map(([titre, rangs], gi) => (
          <Monte key={titre} n={gi + 1}>
            <Bloc titre={titre}>
              {rangs.map(([ic, t, r, phrase, nb], i) => (
                <Rang key={r} ic={ic} t={t} s={phrase || ' '} premier={i === 0} onPress={() => router.push(r as any)}
                  droite={nb ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: C.bleu, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><T g s={12} c={C.encre} style={NUM}>{nb}</T></View>
                      <Ic n="chevron_right" s={16} c={C.gris} />
                    </View>
                  ) : undefined} />
              ))}
            </Bloc>
          </Monte>
        ))}

        <Monte n={LIGNES.length + 1}>
          <Bloc titre="Réglages">
            <Rang premier ic={C.sombre ? 'dark_mode' : 'light_mode'} t="Affichage" s={C.sombre ? 'Sombre, plus doux le soir' : 'Clair, plus lisible en plein jour'}
              droite={<SoleilLune nuit={nuitVue} changer={n => { vibre(); setNuitVue(n); setTimeout(() => { const avant = C.sombre; theme.appliquer(n ? 'sombre' : 'clair'); if (avant !== C.sombre) setTimeout(() => router.navigate('/plus'), 60); }, anime() ? 240 : 0); }} />} />
            <Rang ic="translate" t="Langues du micro" s={l2 ? `${nomLangue(l1)} + ${nomLangue(l2)} · restez appuyé sur le micro pour changer` : `${nomLangue(l1)} seulement · touchez pour ajouter une 2e langue`}
              onPress={() => setLangue2(l2 || '')} />
          </Bloc>
        </Monte>
      </ScrollView>

      <Tiroir ouvert={langue2 !== null} fermer={() => setLangue2(null)} titre="2e langue du micro" ok={garderLangue} charge={occupe}>
        <T s={14} c={C.gris}>Vous mélangez le {nomLangue(l1).toLowerCase()} avec une autre langue ? Restez appuyé sur le micro et glissez pour passer de l’une à l’autre.</T>
        <ScrollView style={{ maxHeight: 360 }}>
          {([['', 'Aucune, je parle une seule langue']] as [string, string][]).concat(LANGS.filter(x => x[0] !== l1)).map(([k, l], i) => (
            <Rang key={k || 'aucune'} premier={i === 0} t={l} onPress={() => setLangue2(k)} droite={langue2 === k ? <Ic n="check" s={20} c={C.texte} /> : <View />} />
          ))}
        </ScrollView>
      </Tiroir>
    </SafeAreaView>
  );
}

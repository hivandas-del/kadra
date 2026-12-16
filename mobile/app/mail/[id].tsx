// Conversation avec un client (id = fiche client) : tous ses e-mails, puis la réponse écrite sur place,
// avec pièces jointes et « Kadra rédige ». ?relance=<document> : la relance est préparée ici, relue, puis envoyée.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, API, dateSql, entete } from '../../src/api';
import { useMicro } from '../../src/micro';
import { C, F, Ic, T, feuille } from '../../src/theme';
import { useApi } from '../../src/useApi';

type Piece = { nom: string; type: string; uri: string; taille: number };

async function ouvrir(p: { id: number; nom: string }) {
  try {
    const f = await File.downloadFileAsync(`${API}/api/pieces/${p.id}`, new File(Paths.cache, String(p.nom).replace(/[^\w.\- ]/g, '_')), { headers: entete(), idempotent: true });
    await Sharing.shareAsync(f.uri);
  } catch (e: any) { Alert.alert('Pièce jointe', e.message); }
}

function Message({ m }: { m: any }) {
  const recu = m.sens === 'recu', rate = String(m.statut || '').startsWith('échec');
  const pieces: { id: number; nom: string }[] = JSON.parse(m.pieces || '[]');
  const c = recu ? C.texte : '#fff', c2 = recu ? C.gris : 'rgba(255,255,255,.65)';
  return (
    <View style={{ alignSelf: recu ? 'flex-start' : 'flex-end', maxWidth: '90%' }}>
      <T s={12} g c={C.gris} style={{ marginBottom: 4, marginHorizontal: 6, textAlign: recu ? 'left' : 'right' }}>
        {dateSql(m.created_at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{rate ? '  ·  ' : ''}{rate && <T s={12} g c={C.rouge}>Pas parti</T>}
      </T>
      <View style={[st.bulle, recu ? st.recu : st.envoye]}>
        <T g s={14} c={c2}>{m.sujet}</T>
        <T s={15} c={c} style={{ marginTop: 6, lineHeight: 22 }}>{String(m.corps || '').trim()}</T>
        {pieces.map(p => (
          <Pressable key={p.id} onPress={() => ouvrir(p)} style={[st.pj, !recu && st.pjNuit]}><Ic n="attach_file" s={16} c={recu ? C.bleu : '#fff'} /><T s={13} g c={recu ? C.bleu : '#fff'} lignes={1} style={{ flexShrink: 1 }}>{p.nom}</T></Pressable>
        ))}
        {!recu && /PDF/.test(m.statut) && <View style={[st.pj, st.pjNuit]}><Ic n="picture_as_pdf" s={16} c="#fff" /><T s={13} g c="#fff">PDF du document</T></View>}
      </View>
    </View>
  );
}

export default function Conversation() {
  const { id, nom, relance, numero, consigne } = useLocalSearchParams<{ id: string; nom?: string; relance?: string; numero?: string; consigne?: string }>();
  const bas = useSafeAreaInsets().bottom;
  // id = 'nouveau' : e-mail à n'importe qui (un client de la liste ou une adresse tapée).
  const nouveau = id === 'nouveau';
  const [dest, setDest] = useState<any>(null);
  const [aTexte, setATexte] = useState('');
  const clients = useApi<any[]>(nouveau ? 'clients' : 'me');
  const cli = nouveau ? dest?.id || 0 : +id || 0;
  const q = aTexte.trim().toLowerCase();
  const proposes = nouveau && !dest && q && Array.isArray(clients.data) ? clients.data.filter(c => `${c.nom} ${c.email}`.toLowerCase().includes(q)).slice(0, 5) : [];
  const fil = useApi<any[]>(cli ? `clients/${cli}/emails` : 'me'); // sans fiche client (relance seule) : rien à montrer
  const me = useApi<any>('me');
  const micro = useMicro(me.data?.user?.langue || 'fr-FR');
  const [sujet, setSujet] = useState('');
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [occupe, setOccupe] = useState('');
  const defile = useRef<any>(null);
  const client = useApi<any>(cli ? `clients/${cli}` : 'me');
  const adr = String(client.data?.email || '').toLowerCase();
  // Seulement l'échange avec le client : pas les avis que Kadra envoie à l'artisan (« devis signé… »).
  const msgs: any[] = cli && !nouveau && Array.isArray(fil.data) ? fil.data.filter(m => m.sens === 'recu' || String(m.a).toLowerCase() === adr).reverse() : [];
  const dernierRecu = [...msgs].reverse().find(m => m.sens === 'recu');

  // Relance : texte préparé par le serveur ; sinon « Re: » du dernier e-mail du client.
  useEffect(() => {
    if (relance) api(`documents/${relance}/relance`).then(r => { setSujet(r.sujet); micro.setTexte(r.corps); }).catch(e => Alert.alert('Relance', e.message));
  }, [relance]);
  useEffect(() => { if (!relance && !sujet && dernierRecu) setSujet(dernierRecu.sujet.startsWith('Re:') ? dernierRecu.sujet : `Re: ${dernierRecu.sujet}`); }, [dernierRecu?.id]);
  // Ouvrir la conversation = ses e-mails reçus sont lus.
  useEffect(() => { const ids = msgs.filter(m => m.sens === 'recu' && !m.lu).map(m => m.id); if (ids.length) api('mails/lus', { ids }).catch(() => {}); }, [fil.data]);

  const joindre = async () => {
    const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (r.canceled) return;
    const n = [...pieces, ...r.assets.map(a => ({ nom: a.name, type: a.mimeType || 'application/octet-stream', uri: a.uri, taille: a.size || 0 }))];
    if (n.length > 5) return Alert.alert('', '5 pièces jointes au plus.');
    if (n.reduce((s, p) => s + p.taille, 0) > 15e6) return Alert.alert('Pièces jointes trop lourdes', '15 Mo en tout au plus.');
    setPieces(n);
  };
  // Venu de l'assistant (« dis-lui que… ») : Kadra rédige tout de suite, l'artisan relit et envoie.
  const lance = useRef(false);
  useEffect(() => { if (consigne && cli && fil.data && !lance.current) { lance.current = true; rediger(consigne); } }, [fil.data]);
  const rediger = async (dit?: string) => {
    micro.arreter();
    setOccupe('kadra');
    try {
      const r = await api(`clients/${cli}/brouillon`, { consigne: dit ?? micro.texte, reponse_a: dernierRecu?.id });
      if (r.sujet) setSujet(r.sujet);
      micro.setTexte(r.corps);
    } catch (e: any) { Alert.alert('Kadra n’a pas pu écrire', e.message); }
    finally { setOccupe(''); }
  };
  const envoyer = async () => {
    micro.arreter();
    if (!sujet.trim() || !micro.texte.trim()) return Alert.alert('', 'Objet et message obligatoires.');
    setOccupe('envoi');
    try {
      const fichiers = await Promise.all(pieces.map(async p => ({ nom: p.nom, type: p.type, data: await new File(p.uri).base64() })));
      const corps = { sujet, corps: micro.texte, fichiers };
      if (nouveau && !dest && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(aTexte.trim())) { setOccupe(''); return Alert.alert('À qui ?', 'Choisissez un client ou tapez une adresse e-mail.'); }
      const r = relance ? await api(`documents/${relance}/relancer`, corps)
        : nouveau ? await api('mails/envoyer', { ...corps, to: dest?.email || aTexte.trim(), client_id: dest?.id })
        : await api(`clients/${cli}/email`, { ...corps, reponse_a: dernierRecu?.id });
      if (String(r.statut).startsWith('échec')) Alert.alert('E-mail pas parti', r.statut);
      else Alert.alert(relance ? 'Relance envoyée' : 'E-mail envoyé', String(r.statut).startsWith('simulé') ? 'Envoi simulé : aucune boîte mail branchée.' : undefined);
      micro.setTexte(''); setPieces([]);
      if (relance || nouveau) router.back(); else fil.relire();
    } catch (e: any) { Alert.alert('E-mail pas parti', e.message); }
    finally { setOccupe(''); }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.fond }} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: nouveau ? 'Nouveau message' : nom || (cli && client.data?.nom) || (relance ? 'Relance' : 'E-mails') }} />
      {nouveau ? (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }} keyboardShouldPersistTaps="handled">
          <View style={st.a}>
            <T g c={C.gris}>À</T>
            {dest ? (
              <Pressable onPress={() => setDest(null)} style={st.puce}><T g c="#fff">{dest.nom}</T><Ic n="close" s={14} c="#fff" /></Pressable>
            ) : (
              <TextInput value={aTexte} onChangeText={setATexte} autoFocus autoCapitalize="none" keyboardType="email-address" style={[st.texte, { minHeight: 0, flex: 1, paddingVertical: 4 }]} />
            )}
          </View>
          {!!dest && <T s={13} c={C.gris} style={{ marginLeft: 4 }}>{dest.email || 'Pas d’adresse e-mail sur sa fiche'}</T>}
          {proposes.map(c => (
            <Pressable key={c.id} onPress={() => { setDest(c); setATexte(''); }} style={({ pressed }) => [st.prop, pressed && { opacity: 0.6 }]}>
              <View style={st.av}><T g c={C.bleu}>{String(c.nom).trim()[0]?.toUpperCase()}</T></View>
              <View style={{ flex: 1 }}><T g lignes={1}>{c.nom}</T><T s={13} c={C.gris} lignes={1}>{c.email || 'Pas d’adresse e-mail'}</T></View>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <ScrollView ref={defile} contentContainerStyle={{ padding: 16, gap: 16 }} onContentSizeChange={() => setTimeout(() => defile.current?.scrollToEnd({ animated: false }), 50)} keyboardShouldPersistTaps="handled">
          {fil.charge && !msgs.length && cli > 0 && <ActivityIndicator color={C.bleu} />}
          {msgs.map(m => <Message key={m.id} m={m} />)}
          {!msgs.length && !fil.charge && !relance && <T c={C.gris} style={{ textAlign: 'center' }}>Pas encore d’e-mail avec ce client.</T>}
        </ScrollView>
      )}

      <View style={[st.compose, { paddingBottom: bas + 10 }]}>
        {!!relance && <View style={st.bandeau}><Ic n="picture_as_pdf" s={16} c={C.bleu} /><T s={13} g c={C.bleu}>{numero || 'Facture'} jointe en PDF</T></View>}
        <TextInput value={sujet} onChangeText={setSujet} placeholder="Objet" placeholderTextColor="#9AA3B2" style={st.objet} />
        <TextInput multiline value={micro.texte + (micro.enCours ? ` ${micro.enCours}` : '')} onChangeText={micro.setTexte} editable={!micro.ecoute} style={st.texte} />
        {pieces.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {pieces.map((p, i) => (
              <Pressable key={i} onPress={() => setPieces(pieces.filter((_, j) => j !== i))} style={[st.pj, { marginTop: 0 }]}>
                <Ic n="attach_file" s={16} c={C.bleu} /><T s={13} g c={C.bleu} lignes={1} style={{ maxWidth: 160 }}>{p.nom}</T><Ic n="close" s={14} c={C.gris} />
              </Pressable>
            ))}
          </ScrollView>
        )}
        {!!micro.erreur && <T s={13} c={C.rouge}>{micro.erreur}</T>}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Pressable onPress={joindre} hitSlop={6} style={st.rond} accessibilityLabel="Joindre un fichier"><Ic n="attach_file" s={20} c={C.texte} /></Pressable>
          <Pressable onPress={micro.basculer} hitSlop={6} style={[st.rond, micro.ecoute && { backgroundColor: C.rouge }]} accessibilityLabel="Dicter">
            <Ic n={micro.ecoute ? 'stop' : 'mic'} s={20} c={micro.ecoute ? '#fff' : C.texte} />
          </Pressable>
          {cli > 0 && (
            <Pressable onPress={() => rediger()} disabled={!!occupe} style={st.rond} accessibilityLabel="Kadra rédige">
              {occupe === 'kadra' ? <ActivityIndicator color={C.bleu} /> : <Ic n="auto_awesome" s={20} c={C.bleu} />}
            </Pressable>
          )}
          <View style={{ flex: 1 }} />
          <Pressable onPress={envoyer} disabled={!!occupe} style={st.envoyer} accessibilityLabel="Envoyer">
            {occupe === 'envoi' ? <ActivityIndicator color={C.encre} /> : <><T g c={C.encre}>Envoyer</T><Ic n="send" s={18} c={C.encre} /></>}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
const st = feuille(() => StyleSheet.create({
  bulle: { borderRadius: 14, padding: 14 },
  recu: { backgroundColor: C.carte, borderTopLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait },
  envoye: { backgroundColor: C.nuit, borderTopRightRadius: 4 },
  pj: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.clair, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginTop: 10, alignSelf: 'flex-start' },
  pjNuit: { backgroundColor: 'rgba(255,255,255,.12)' },
  compose: { backgroundColor: C.carte, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.trait, paddingHorizontal: 16, paddingTop: 14, gap: 10 },
  bandeau: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', backgroundColor: C.clair, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  objet: { fontFamily: F.g, fontSize: 16, color: C.texte, borderBottomWidth: 1, borderBottomColor: C.trait, paddingVertical: 8 },
  texte: { fontFamily: F.r, fontSize: 16, lineHeight: 23, color: C.texte, minHeight: 90, maxHeight: 420, textAlignVertical: 'top' },
  rond: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.champ, alignItems: 'center', justifyContent: 'center' },
  envoyer: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: C.bleu, borderRadius: 14, paddingHorizontal: 20, height: 48 },
  a: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.carte, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait, paddingHorizontal: 16, minHeight: 54 },
  puce: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.nuit, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  prop: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.carte, borderRadius: 12, padding: 12 },
  av: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.clair, alignItems: 'center', justifyContent: 'center' },
}));

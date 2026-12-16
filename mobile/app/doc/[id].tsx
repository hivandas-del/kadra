// Fiche d'un devis / d'une facture : la vraie feuille, qu'on corrige du doigt (toucher une ligne) ou à la voix, puis qu'on envoie.
import { File, Paths } from 'expo-file-system';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API, api, entete, etat, euros, page } from '../../src/api';
import Feuille from '../../src/Feuille';
import { useMicro } from '../../src/micro';
import { Bouton, C, Champ, F, Ic, Pastille, T, feuille } from '../../src/theme';
import { useApi } from '../../src/useApi';

const nombre = (v: string) => (v.trim() === '' ? null : +v.replace(',', '.').replace(/\s/g, '') || 0);
const ecrit = (n: any) => (n == null || n === '' ? '' : String(n).replace('.', ','));
type Edition = { i: number; l: any; neuf?: boolean } | { entete: true; c: any } | null;

export default function Fiche() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bas = useSafeAreaInsets().bottom;
  const me = useApi<any>('me');
  const [d, setD] = useState<any>();
  const [html, setHtml] = useState<string>();
  const [erreur, setErreur] = useState('');
  const [edition, setEdition] = useState<Edition>(null);
  const [envoi, setEnvoi] = useState(false);
  const [occupe, setOccupe] = useState('');
  const [voixOuverte, setVoixOuverte] = useState(false);
  const micro = useMicro(me.data?.user?.langue || 'fr-FR');

  const relire = useCallback(async () => {
    try { const [doc, h] = await Promise.all([api(`documents/${id}`), page(`documents/${id}/html`)]); setD(doc); setHtml(h); setErreur(''); }
    catch (e: any) { setErreur(e.message); }
  }, [id]);
  useFocusEffect(useCallback(() => { relire(); }, [relire]));

  const role = me.data?.user?.role;
  const fige = !d || role === 'lecture' || (d.type === 'facture' && (d.numero || role !== 'admin'));
  const lignes: any[] = d?.data?.lignes || [];

  const enregistrer = async (data: any) => {
    setOccupe('Enregistrement…');
    try { await api(`documents/${id}`, { data }, 'PUT'); await relire(); setEdition(null); }
    catch (e: any) { Alert.alert('Pas enregistré', e.message); }
    finally { setOccupe(''); }
  };
  const garderLigne = (i: number, l: any | null) => {
    const ls = lignes.slice();
    if (l === null) ls.splice(i, 1); else ls[i] = l;
    enregistrer({ ...d.data, lignes: ls });
  };
  const nouvelleLigne = () => {
    const tva = lignes.find(l => l.type !== 'section')?.tva ?? 10;
    setEdition({ i: lignes.length, neuf: true, l: { type: 'ligne', designation: '', description: '', qte: 1, unite: 'u', pu: '', tva } });
  };
  const modifierVoix = async () => {
    micro.arreter();
    const t = micro.texte.trim();
    if (!t) return setVoixOuverte(false);
    setVoixOuverte(false); setOccupe('Kadra modifie le devis…');
    try { await api('ai/devis', { transcript: t, doc_id: +id }); micro.setTexte(''); await relire(); }
    catch (e: any) { Alert.alert('Kadra n’a pas pu modifier', e.message); }
    finally { setOccupe(''); }
  };
  const partagerPdf = async () => {
    setEnvoi(false); setOccupe('Préparation du PDF…');
    try {
      const f = await File.downloadFileAsync(`${API}/api/documents/${id}/pdf`, new File(Paths.cache, `${(d.numero || 'document').replace(/[^\w-]/g, '_')}.pdf`), { headers: entete(), idempotent: true });
      setOccupe('');
      await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf' });
    } catch (e: any) { Alert.alert('PDF impossible', e.message); }
    finally { setOccupe(''); }
  };
  const envoyerMail = async () => {
    setEnvoi(false);
    try {
      const m = await api(`documents/${id}/mail`);
      if (!m.to) return Alert.alert('Pas d’adresse e-mail', 'Touchez le haut de la feuille pour ajouter l’e-mail du client.');
      Alert.alert('Envoyer au client ?', `Le ${d.type === 'facture' ? 'facture' : 'devis'} part par e-mail à ${m.to}, avec le PDF et le lien pour ${d.type === 'devis' ? 'signer' : 'payer'}.`, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Envoyer', onPress: async () => {
          setOccupe('Envoi…');
          try { const r = await api(`documents/${id}/send`, m); Alert.alert(String(r.statut).startsWith('échec') ? 'Pas parti' : 'Envoyé', String(r.statut)); relire(); }
          catch (e: any) { Alert.alert('Pas parti', e.message); } finally { setOccupe(''); }
        } },
      ]);
    } catch (e: any) { Alert.alert('Impossible', e.message); }
  };

  if (!d) return <View style={{ padding: 16 }}><Stack.Screen options={{ title: '' }} /><T c={erreur ? C.rouge : C.gris}>{erreur || 'Chargement…'}</T></View>;
  const e = etat(d);
  return (
    <View style={{ flex: 1, backgroundColor: C.fond }}>
      <Stack.Screen options={{ title: d.numero || (d.type === 'facture' ? 'Facture brouillon' : 'Devis brouillon'), headerRight: () => <Pastille {...e} /> }} />
      <View style={{ paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T g s={17} lignes={2}>{d.data?.client?.nom || d.client_nom || 'Sans client'}</T>
          {!!d.data?.objet && <T s={13} c={C.gris} lignes={1}>{d.data.objet}</T>}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T x s={22} style={{ letterSpacing: -0.5 }}>{euros(d.total_ttc)}</T>
          <T s={12} c={C.gris}>{euros(d.total_ht)} HT</T>
        </View>
      </View>
      {d.type === 'devis' && d.data?.questions?.length > 0 && (
        <View style={st.questions}>
          <T g s={14}>Kadra vous demande</T>
          {d.data.questions.slice(0, 3).map((q: string, i: number) => <T key={i} s={13}>• {q}</T>)}
          {!fige && <Pressable onPress={() => enregistrer({ ...d.data, questions: [] })} hitSlop={8} style={{ alignSelf: 'flex-end', marginTop: 4 }}>
            <T g s={13} style={{ textDecorationLine: 'underline' }}>C’est réglé</T>
          </Pressable>}
        </View>
      )}
      {!fige && <T s={12} c={C.gris} style={{ textAlign: 'center', marginBottom: 6 }}>Touchez une ligne pour la changer, ou le haut pour le client</T>}
      <Feuille html={html} style={{ marginHorizontal: 10 }}
        onLigne={fige ? undefined : i => lignes[i] && setEdition({ i, l: { ...lignes[i] } })}
        onEntete={fige ? undefined : () => setEdition({ entete: true, c: { ...d.data.client, objet: d.data.objet || '', adresse_chantier: d.data.adresse_chantier || '' } })} />

      <View style={[st.bas, { paddingBottom: Math.max(bas, 12) }]}>
        {!fige && <Pressable onPress={nouvelleLigne} style={st.rond} accessibilityLabel="Ajouter une ligne"><Ic n="add" s={26} /></Pressable>}
        {!fige && (
          <Pressable onPress={() => { setVoixOuverte(true); micro.setTexte(''); micro.ecouter(); }} style={st.voix}>
            <Ic n="mic" s={22} c={C.encre} /><T g c={C.encre}>Modifier à la voix</T>
          </Pressable>
        )}
        {fige && <Bouton titre="Partager le PDF" ic="share" plein={false} onPress={partagerPdf} style={{ flex: 1 }} />}
        <Pressable onPress={() => setEnvoi(true)} style={[st.rond, { backgroundColor: C.bleu, borderColor: C.bleu }, fige && { width: undefined, flex: 1, flexDirection: 'row', gap: 8 }]} accessibilityLabel="Envoyer">
          <Ic n="send" s={22} c={C.encre} />{fige && <T g c={C.encre}>Envoyer</T>}
        </Pressable>
      </View>

      {!!occupe && <View style={st.voileOccupe}><View style={st.bulle}><ActivityIndicator color={C.bleu} /><T g>{occupe}</T></View></View>}

      {/* Modifier à la voix : ce qu'on dit s'affiche, puis Kadra change le devis */}
      <Modal visible={voixOuverte} transparent animationType="slide" onRequestClose={() => { micro.arreter(); setVoixOuverte(false); }}>
        <KeyboardAvoidingView behavior="padding" style={st.fondModal}>
          <View style={[st.tiroir, { paddingBottom: bas + 20 }]}>
            <T x s={20}>Dites ce qu’il faut changer</T>
            <T s={13} c={C.gris} style={{ marginTop: 2 }}>Ex. : « ajoute 3 prises à 45 € », « enlève la peinture du plafond », « mets la TVA à 20 % »</T>
            <View style={st.dit}>
              <TextInput multiline value={micro.texte + (micro.enCours ? ` ${micro.enCours}` : '')} onChangeText={micro.setTexte} editable={!micro.ecoute}
                
                style={{ fontFamily: F.r, fontSize: 17, color: C.texte, minHeight: 60, textAlignVertical: 'top', padding: 0 }} />
            </View>
            {!!micro.erreur && <T c={C.rouge}>{micro.erreur}</T>}
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Pressable onPress={() => { micro.arreter(); setVoixOuverte(false); }} style={[st.rond, { borderColor: C.trait }]} accessibilityLabel="Annuler"><Ic n="close" s={22} c={C.gris} /></Pressable>
              <Pressable onPress={micro.basculer} style={[st.rond, micro.ecoute && { backgroundColor: C.rouge, borderColor: C.rouge }]} accessibilityLabel={micro.ecoute ? 'Arrêter' : 'Parler'}>
                <Ic n={micro.ecoute ? 'stop' : 'mic'} s={22} c={micro.ecoute ? '#fff' : C.texte} />
              </Pressable>
              <Bouton titre="Envoyer à Kadra" ic="auto_awesome" onPress={modifierVoix} style={[{ flex: 1 }, !micro.texte.trim() && { opacity: 0.4 }]} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Envoyer */}
      <Modal visible={envoi} transparent animationType="slide" onRequestClose={() => setEnvoi(false)}>
        <Pressable style={st.fondModal} onPress={() => setEnvoi(false)}>
          <Pressable style={[st.tiroir, { paddingBottom: bas + 20, gap: 10 }]}>
            <T x s={20} style={{ marginBottom: 6 }}>Envoyer {d.type === 'facture' ? 'la facture' : 'le devis'}</T>
            <Bouton titre="Par e-mail au client" ic="mail" onPress={envoyerMail} />
            <Bouton titre="Partager le PDF (WhatsApp, SMS…)" ic="share" plein={false} onPress={partagerPdf} />
          </Pressable>
        </Pressable>
      </Modal>

      <Editeur edition={edition} fermer={() => setEdition(null)} bas={bas}
        garderLigne={garderLigne}
        garderEntete={c => { const { objet, adresse_chantier, ...client } = c; enregistrer({ ...d.data, client, objet, adresse_chantier }); }} />
    </View>
  );
}

// Tiroir pour modifier une ligne (comme on écrit un message) ou le client et l'objet.
function Editeur({ edition, fermer, bas, garderLigne, garderEntete }: { edition: Edition; fermer: () => void; bas: number; garderLigne: (i: number, l: any | null) => void; garderEntete: (c: any) => void }) {
  const haut = useSafeAreaInsets().top;
  const [v, setV] = useState<any>({});
  const [cle, setCle] = useState<any>(null);
  if (edition !== cle) { setCle(edition); setV(edition ? ('l' in edition ? { ...edition.l, qte: ecrit(edition.l.qte), pu: ecrit(edition.l.pu) } : edition.c) : {}); }
  if (!edition) return null;
  const ch = (k: string) => ({ value: String(v[k] ?? ''), onChangeText: (x: string) => setV({ ...v, [k]: x }) });
  const ligne = 'l' in edition, section = ligne && edition.l.type === 'section';
  const pu = nombre(String(v.pu ?? '')), total = pu == null ? null : (nombre(String(v.qte ?? '')) || 0) * pu;
  const garder = () => {
    if (!ligne) return garderEntete(v);
    if (section) return garderLigne(edition.i, { ...edition.l, designation: v.designation });
    if (!String(v.designation || '').trim()) return Alert.alert('Écrivez ce que vous faites', 'La désignation est vide.');
    const { montant, ...l } = { ...edition.l, ...v, qte: nombre(String(v.qte ?? '')) ?? 1, pu };
    garderLigne(edition.i, pu == null && edition.l.montant != null ? { ...l, montant } : l);
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={fermer}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, paddingTop: haut + 8 }}>
        <Pressable style={st.fondModal} onPress={fermer}>
          <Pressable style={[st.tiroir, { paddingBottom: bas + 16, maxHeight: '100%' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T x s={20}>{!ligne ? 'Client et objet' : section ? 'Titre de la section' : 'Ligne du devis'}</T>
              <Pressable onPress={fermer} hitSlop={12}><Ic n="close" s={22} c={C.gris} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingTop: 12 }} style={{ maxHeight: 460, flexShrink: 1 }}>
              {ligne ? <>
                <Champ label={section ? 'Titre' : 'Désignation'} multiline autoFocus {...ch('designation')} />
                {!section && <>
                  <Champ label="Détail (facultatif)" multiline {...ch('description')} />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Champ label="Quantité" keyboardType="decimal-pad" style={{ flex: 1 }} {...ch('qte')} />
                    <Champ label="Unité" style={{ flex: 1 }} {...ch('unite')} />
                    <Champ label="Prix HT (€)" keyboardType="decimal-pad" style={{ flex: 1.3 }} {...ch('pu')} />
                  </View>
                  <T s={14} c={C.gris}>{total == null ? (edition.l.montant != null ? <>Montant tapé : <T g>{euros(edition.l.montant)} HT</T></> : 'Sans prix : comprise dans le prix global du devis.') : <>Montant de la ligne : <T g>{euros(total)} HT</T></>}</T>
                </>}
              </> : <>
                <Champ label="Nom du client" autoFocus {...ch('nom')} />
                <Champ label="Adresse du client" multiline {...ch('adresse')} />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Champ label="Téléphone" keyboardType="phone-pad" style={{ flex: 1 }} {...ch('tel')} />
                  <Champ label="E-mail" keyboardType="email-address" autoCapitalize="none" style={{ flex: 1.4 }} {...ch('email')} />
                </View>
                <Champ label="Objet du devis" {...ch('objet')} />
                <Champ label="Adresse du chantier" multiline {...ch('adresse_chantier')} />
              </>}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              {ligne && !edition.neuf && (
                <Pressable onPress={() => Alert.alert('Supprimer cette ligne ?', String(edition.l.designation || ''), [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: () => garderLigne(edition.i, null) }])}
                  style={st.rond} accessibilityLabel="Supprimer la ligne"><Ic n="delete" s={22} c={C.rouge} /></Pressable>
              )}
              <Bouton titre="Enregistrer" ic="check" onPress={garder} style={{ flex: 1 }} />
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = feuille(() => StyleSheet.create({
  questions: { backgroundColor: C.jaune, borderRadius: 12, padding: 12, marginHorizontal: 12, marginBottom: 8, gap: 2 },
  bas: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 10 },
  rond: { width: 54, height: 54, borderRadius: 16, borderWidth: 1, borderColor: C.trait, backgroundColor: C.carte, alignItems: 'center', justifyContent: 'center' },
  voix: { flex: 1, height: 54, borderRadius: 16, backgroundColor: C.bleu, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, },
  fondModal: { flex: 1, backgroundColor: 'rgba(10,12,16,.45)', justifyContent: 'flex-end' },
  tiroir: { backgroundColor: C.carte, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 12 },
  dit: { minHeight: 90, backgroundColor: C.champ, borderRadius: 12, padding: 14, justifyContent: 'center' },
  voileOccupe: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.sombre ? 'rgba(15,16,19,.6)' : 'rgba(243,242,238,.6)', alignItems: 'center', justifyContent: 'center' },
  bulle: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: C.carte, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.trait },
}));

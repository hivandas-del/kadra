// Dépenses : « Photographier un ticket » ouvre l'appareil photo, Kadra lit le ticket (POST /api/ai/ticket) et remplit la fiche à relire.
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { api, euros } from '../src/api';
import { Bouton, C, T } from '../src/theme';
import { Bloc, Page, Puces, Rang, Saisie, Tiroir } from '../src/ui';
import { useApi } from '../src/useApi';

const CATS: [string, string][] = [['materiaux', 'Matériaux'], ['sous_traitance', 'Sous-traitance'], ['location', 'Location'], ['outillage', 'Outillage'], ['carburant', 'Carburant'], ['autre', 'Autre']];
const mois = (d: string) => new Date(d.slice(0, 7) + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
const nombre = (s: string) => +String(s || '').replace(',', '.').replace(/[^\d.]/g, '') || 0;

export default function Depenses() {
  const { data, charge, relire } = useApi<any[]>('depenses');
  const chantiers = useApi<any[]>('chantiers');
  const [f, setF] = useState<any>(null);
  const [lit, setLit] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const groupes = new Map<string, any[]>();
  for (const d of (data || []).slice().sort((a, b) => b.date.localeCompare(a.date))) groupes.set(d.date.slice(0, 7), [...(groupes.get(d.date.slice(0, 7)) || []), d]);

  const photo = async (camera: boolean) => {
    const p = camera ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true };
    if (!p.granted) return Alert.alert('', 'Autorisez l’appareil photo dans les réglages du téléphone.');
    const r = await (camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync)({ mediaTypes: ['images'], quality: 0.6, base64: true });
    if (r.canceled || !r.assets[0]?.base64) return;
    const justificatif = `data:image/jpeg;base64,${r.assets[0].base64}`;
    setLit(true);
    try {
      const t = await api('ai/ticket', { justificatif });
      setF({ ...t, ttc: String(t.ttc || ''), tva: String(t.tva || ''), justificatif, date: t.date || new Date().toISOString().slice(0, 10) });
    } catch (e: any) { Alert.alert('Ticket illisible', `${e.message}\nRemplissez à la main.`); setF({ justificatif, date: new Date().toISOString().slice(0, 10), categorie: 'materiaux' }); }
    finally { setLit(false); }
  };
  const enregistrer = async () => {
    if (!nombre(f.ttc)) return Alert.alert('', 'Le montant TTC est obligatoire.');
    setOccupe(true);
    try {
      const corps = { date: f.date, fournisseur: f.fournisseur || '', libelle: f.libelle || '', categorie: f.categorie || 'autre', ttc: nombre(f.ttc), tva: nombre(f.tva), chantier_id: f.chantier_id || null, ...(f.justificatif && { justificatif: f.justificatif }) };
      f.id ? await api(`depenses/${f.id}`, corps, 'PUT') : await api('depenses', corps);
      setF(null); relire();
    } catch (e: any) { Alert.alert('Pas enregistrée', e.message); } finally { setOccupe(false); }
  };
  const v = (k: string) => ({ v: f?.[k] || '', set: (x: string) => setF({ ...f, [k]: x }) });
  return (
    <Page titre="Dépenses" charge={charge} relire={relire}
      bas={<View style={{ flexDirection: 'row', gap: 10 }}>
        <Bouton titre="Photographier un ticket" ic="photo_camera" onPress={() => photo(true)} style={{ flex: 1 }} />
        <Bouton titre="" ic="add" onPress={() => setF({ date: new Date().toISOString().slice(0, 10), categorie: 'materiaux' })} plein={false} style={{ paddingHorizontal: 20, backgroundColor: C.carte }} />
      </View>}>
      {lit && <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.carte, borderRadius: 12, padding: 16 }}><ActivityIndicator color={C.texte} /><T g>Kadra lit le ticket…</T></View>}
      {/* Le mois en cours en une phrase : ce que l'artisan a sorti et la TVA qu'il récupère */}
      {(() => {
        const l = groupes.get(new Date().toISOString().slice(0, 7)) || [];
        if (!l.length) return null;
        const ttc = l.reduce((x, d) => x + d.ttc, 0), tva = l.reduce((x, d) => x + (d.tva || 0), 0);
        return (
          <View style={{ paddingHorizontal: 4, gap: 2 }}>
            <T s={14} c={C.gris}>Dépensé en {mois(new Date().toISOString())}</T>
            <T x s={32} style={{ letterSpacing: -1 }}>{euros(ttc)}</T>
            <T s={14} c={C.gris}>dont {euros(tva)} de TVA à récupérer · {l.length} achat{l.length > 1 ? 's' : ''}</T>
          </View>
        );
      })()}
      {[...groupes].map(([m, l]) => (
        <Bloc key={m} titre={mois(m)} action={<T g c={C.gris}>{euros(l.reduce((s, d) => s + d.ttc, 0))}</T>}>
          {l.map((d, i) => (
            <Rang key={d.id} premier={i === 0} t={d.fournisseur || d.libelle || 'Dépense'} s={[d.libelle && d.fournisseur ? d.libelle : '', d.chantier_nom, d.date.split('-').reverse().slice(0, 2).join('/')].filter(Boolean).join(' · ')}
              droite={<T g>{euros(d.ttc)}</T>} onPress={() => setF({ ...d, ttc: String(d.ttc), tva: String(d.tva), justificatif: undefined })} />
          ))}
        </Bloc>
      ))}
      {!groupes.size && !charge && <T c={C.gris} style={{ textAlign: 'center' }}>Prenez vos tickets en photo : Kadra les lit et les range pour le comptable.</T>}

      {f && (
        <Tiroir ouvert fermer={() => setF(null)} titre={f.id ? 'Dépense' : 'Nouvelle dépense'} ok={enregistrer} charge={occupe}
          suppr={f.id ? () => Alert.alert('Supprimer cette dépense ?', '', [{ text: 'Annuler', style: 'cancel' }, { text: 'Supprimer', style: 'destructive', onPress: async () => { await api(`depenses/${f.id}`, undefined, 'DELETE').catch(e => Alert.alert('', e.message)); setF(null); relire(); } }]) : undefined}>
          <Saisie l="Fournisseur" {...v('fournisseur')} />
          <Saisie l="Achat" {...v('libelle')} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Saisie l="Total TTC (€)" {...v('ttc')} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Saisie l="dont TVA (€)" {...v('tva')} keyboardType="decimal-pad" /></View>
          </View>
          <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>Date de l’achat</T>
          <Puces choix={[...new Set([...[0, 1, 2, 3, 4, 5, 6].map(n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)), f.date].filter(Boolean))].map(j => [j, j === new Date().toISOString().slice(0, 10) ? 'Aujourd’hui' : j === new Date(Date.now() - 864e5).toISOString().slice(0, 10) ? 'Hier' : new Date(j + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })])} v={f.date} set={j => setF({ ...f, date: j })} />
          <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>Catégorie</T>
          <Puces choix={CATS} v={f.categorie || 'autre'} set={k => setF({ ...f, categorie: k })} />
          <T s={13} g c={C.gris} style={{ marginLeft: 4 }}>Pour quel chantier</T>
          <Puces choix={[['', 'Aucun'], ...(chantiers.data || []).filter(c => c.statut !== 'termine').map(c => [String(c.id), c.nom] as [string, string])]} v={String(f.chantier_id || '')} set={k => setF({ ...f, chantier_id: k ? +k : null })} />
          {!f.id && <Bouton titre="Prendre une photo de la galerie" ic="photo_camera" plein={false} onPress={() => { setF(null); photo(false); }} />}
        </Tiroir>
      )}
    </Page>
  );
}

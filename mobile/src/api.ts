// Lien avec le serveur Kadra : même API que le site, session envoyée en « Bearer » (voir sidOf dans server.js).
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

// Adresse du serveur : EXPO_PUBLIC_API_URL pour les essais (ex. http://10.0.2.2:3001 = la démo du PC vue de l'émulateur),
// sinon `extra.apiUrl` de app.json (l'adresse du site en ligne, à mettre le jour de la mise en ligne).
export const API = (process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '').replace(/\/$/, '');

let jeton: string | null = null;
export const lireJeton = async () => (jeton = await SecureStore.getItemAsync('kadra_jeton'));
export const entete = (): Record<string, string> => (jeton ? { Authorization: `Bearer ${jeton}` } : {});

export class ErreurApi extends Error { constructor(msg: string, public status: number) { super(msg); } }

export async function api<T = any>(chemin: string, corps?: object, methode = corps ? 'POST' : 'GET'): Promise<T> {
  if (!API) throw new ErreurApi('Adresse du serveur Kadra non réglée.', 0);
  let r: Response;
  try {
    r = await fetch(`${API}/api/${chemin}`, {
      method: methode,
      headers: { 'Content-Type': 'application/json', 'X-Kadra-App': '1', ...entete() },
      body: corps ? JSON.stringify(corps) : undefined,
    });
  } catch { throw new ErreurApi('Pas de réseau : réessayez.', 0); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErreurApi(j.error || `Erreur ${r.status}`, r.status);
  return j;
}

// Page HTML rendue par le serveur (feuille d'un devis).
export async function page(chemin: string) {
  let r: Response;
  try { r = await fetch(`${API}/api/${chemin}`, { headers: { 'X-Kadra-App': '1', ...entete() } }); }
  catch { throw new ErreurApi('Pas de réseau : réessayez.', 0); }
  if (!r.ok) throw new ErreurApi(`Erreur ${r.status}`, r.status);
  return r.text();
}
export const jetonBrut = () => jeton;

const garder = async (r: { token: string }) => { jeton = r.token; await SecureStore.setItemAsync('kadra_jeton', r.token); };
export const connexion = async (email: string, password: string) => garder(await api('auth/login', { email, password }));
export const inscription = async (corps: { entreprise: string; nom: string; email: string; password: string }) => garder(await api('auth/signup', corps));
export async function deconnexion() {
  await api('auth/logout', {}).catch(() => {});
  jeton = null;
  await SecureStore.deleteItemAsync('kadra_jeton');
}

export const euros = (n: number) => (n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
export const dateFr = (d?: string) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '');
// Date SQLite (« 2026-12-15 09:30:00 », en UTC) → heure si aujourd'hui, « hier », sinon « 12 déc. ».
export const dateSql = (d: string) => new Date(d.replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(d) ? '' : 'Z'));
export const quand = (d: string) => {
  const x = dateSql(d), n = Math.floor((+new Date().setHours(0, 0, 0, 0) - +new Date(+x).setHours(0, 0, 0, 0)) / 864e5);
  return n <= 0 ? x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : n === 1 ? 'hier' : x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

const aujourdhui = () => new Date().toISOString().slice(0, 10);

// Mêmes états que les pastilles du site (pill() dans public/app.js).
export function etat(d: any): { t: string; c: 'gris' | 'bleu' | 'vert' | 'rouge' | 'orange' } {
  if (d.type === 'facture') {
    if (d.kind === 'avoir') return { t: d.numero ? 'Avoir émis' : 'Avoir brouillon', c: 'gris' };
    if (d.statut === 'brouillon') return { t: 'Brouillon', c: 'gris' };
    if (d.regle >= d.total_ttc - 0.005) return { t: 'Payée', c: 'vert' };
    if (d.echeance < aujourdhui()) return { t: 'En retard', c: 'rouge' };
    return d.regle > 0 ? { t: 'Payée en partie', c: 'orange' } : { t: 'À payer', c: 'bleu' };
  }
  return ({ envoye: { t: 'Envoyé', c: 'bleu' }, accepte: { t: 'Accepté', c: 'vert' }, refuse: { t: 'Refusé', c: 'rouge' } } as any)[d.statut] || { t: 'Brouillon', c: 'gris' };
}

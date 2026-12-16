// Ce que Kadra a compris d'une phrase (POST /api/ai/commande) → l'écran à ouvrir. Partagé par le micro de la barre et la page Parler.
import { router } from 'expo-router';

// Page du site demandée → écran de l'appli
const PAGES: Record<string, string> = { accueil: '/', devis: '/devis', factures: '/factures', factures_retard: '/factures', agenda: '/agenda', mails: '/mails', clients: '/clients', chantiers: '/chantiers', notes: '/notes', catalogue: '/catalogue', parametres: '/entreprise', analyse: '/analyse' };

// Vrai si un écran a été ouvert (devis, e-mail, document…) ; sinon c'est à l'appelant de montrer la réponse ou la carte à confirmer.
export function ouvrir(x: any, remplacer = false): boolean {
  const go = (r: any) => { (remplacer ? router.replace : router.push)(r); return true; };
  if (x.action === 'devis') return go({ pathname: '/devis-voix', params: { texte: x.texte } });
  if (x.action === 'email' && x.client_id) return go({ pathname: '/mail/[id]', params: { id: x.client_id, consigne: x.consigne || x.texte } });
  if (x.action !== 'ouvrir') return false;
  if (x.page === 'document' && x.document_id) return go(`/doc/${x.document_id}`);
  if (x.page === 'client' && x.client_id) return go(`/client/${x.client_id}`);
  if (x.page === 'chantier' && x.chantier_id) return go(`/chantier/${x.chantier_id}`);
  return go(PAGES[x.page] || '/');
}

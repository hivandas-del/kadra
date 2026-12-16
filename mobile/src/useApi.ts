import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { api } from './api';

// Données d'un écran, relues à chaque retour sur l'écran ; session expirée = retour à la connexion.
export function useApi<T>(chemin: string) {
  const [data, setData] = useState<T>();
  const [erreur, setErreur] = useState('');
  const [charge, setCharge] = useState(false);
  const relire = useCallback(async () => {
    setCharge(true);
    try { setData(await api<T>(chemin)); setErreur(''); }
    catch (e: any) { if (e.status === 401) router.replace('/login'); else setErreur(e.message); }
    finally { setCharge(false); }
  }, [chemin]);
  useFocusEffect(useCallback(() => { relire(); }, [relire]));
  return { data, erreur, charge, relire };
}

// Pages du site ouvertes dans l'appli (écran /web).
export const site = (p: string, titre: string) => router.push({ pathname: '/web', params: { p: p.startsWith('/') ? p : '/#/' + p, titre } });
export const legal = (ancre: string) => site(`/legal.html#${ancre}`, 'Informations légales');

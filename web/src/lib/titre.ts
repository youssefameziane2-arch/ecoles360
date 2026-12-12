import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SUFFIXE = 'écoles360';

/**
 * Titre et description de la page courante, et les balises qui les répètent
 * pour les moteurs et les aperçus de lien (canonical, Open Graph).
 *
 * SUR UN ANNUAIRE, LE TITRE EST LE PRODUIT. C'est lui qui s'affiche dans les
 * résultats de recherche, dans un onglet, et dans un lien partagé sur
 * WhatsApp — le canal par lequel la plupart des parents marocains se passent
 * une adresse. Un site dont les 8 000 fiches partagent le même titre est
 * indistinguable de lui-même partout où il compte.
 *
 * `titre` à `null` signifie « pas encore chargé » : on laisse alors le titre
 * précédent en place plutôt que d'afficher un intitulé provisoire qui
 * clignoterait à chaque navigation.
 *
 * Un titre qui COMMENCE par la marque est pris tel quel : c'est celui de
 * l'accueil, qui doit rester identique à celui d'`index.html`. L'accueil
 * passait autrefois « écoles360 » seul, et le titre servi par le serveur —
 * le seul que lisent les robots qui n'exécutent pas le JavaScript — était
 * remplacé au chargement par ce mot nu.
 */
export function useTitrePage(titre: string | null, description?: string): void {
  const { pathname } = useLocation();

  useEffect(() => {
    if (titre === null) return;

    const complet = titre.startsWith(SUFFIXE) ? titre : `${titre} — ${SUFFIXE}`;

    document.title = complet;
    poserMeta('property', 'og:title', complet);
  }, [titre]);

  useEffect(() => {
    if (!description) return;

    poserMeta('name', 'description', description);
    poserMeta('property', 'og:description', description);
  }, [description]);

  // L'ADRESSE CANONIQUE EST CELLE DU DOMAINE NU, sans chaîne de requête. Une
  // même liste filtrée de dix façons (`?page=2&tri=note`…) serait sinon vue
  // comme dix pages qui se font concurrence dans l'index.
  useEffect(() => {
    const adresse = `${window.location.origin}${pathname}`;

    poserLien('canonical', adresse);
    poserMeta('property', 'og:url', adresse);
  }, [pathname]);
}

/**
 * Marque la page courante comme à ne pas indexer, tant qu'elle est affichée.
 *
 * Pour les pages « introuvable » rendues par l'application : le serveur ne
 * peut pas savoir qu'une fiche n'existe pas et répond 200 — cette balise est
 * ce qui empêche Google d'indexer la page d'erreur à la place.
 */
export function useNonIndexable(): void {
  useEffect(() => {
    const balise = poserMeta('name', 'robots', 'noindex');

    return () => balise.remove();
  }, []);
}

function poserMeta(attribut: 'name' | 'property', cle: string, valeur: string): HTMLMetaElement {
  let balise = document.head.querySelector<HTMLMetaElement>(`meta[${attribut}="${cle}"]`);

  if (!balise) {
    balise = document.createElement('meta');
    balise.setAttribute(attribut, cle);
    document.head.appendChild(balise);
  }

  balise.content = valeur;

  return balise;
}

function poserLien(rel: string, href: string): void {
  let balise = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);

  if (!balise) {
    balise = document.createElement('link');
    balise.rel = rel;
    document.head.appendChild(balise);
  }

  balise.href = href;
}

/** Même effet que `useNonIndexable`, à poser dans une branche de rendu conditionnelle. */
export function NonIndexable(): null {
  useNonIndexable();

  return null;
}

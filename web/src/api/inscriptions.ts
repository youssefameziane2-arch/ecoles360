import { apiFetch } from './client';
import type { TypeEtablissement } from './etablissements';

/**
 * Formules proposées — libellés de la maquette `isInscription` (`insPlanOpts`).
 *
 * LA MÊME LISTE QUE LE DTO SERVEUR, aux mêmes mots près : l'API les refuse
 * hors de cette liste (422). Les faire diverger d'un caractère rendrait le
 * formulaire infranchissable sans que rien ne l'explique au visiteur.
 */
export const FORMULES = [
  'Essai gratuit 1 mois',
  'Abonnement mensuel',
  'Abonnement annuel −10 %',
  'Paiement à la vue',
  'À définir avec un conseiller',
] as const;

export type Formule = (typeof FORMULES)[number];

export interface DemandeInscription {
  etablissement_nom: string;
  ville?: string;
  quartier?: string;
  type_vise?: TypeEtablissement;
  contact_nom: string;
  contact_fonction?: string;
  telephone: string;
  email?: string;
  formule_visee?: Formule;
  message?: string;
  consentement: boolean;
  /** Rendu par la première étape — complète la demande au lieu d'en créer une seconde. */
  jeton_reprise?: string;
}

export interface AccuseInscription {
  recue_le: string;
  message: string;
}

/**
 * `POST /inscriptions` — demande de référencement.
 *
 * Trois par heure et par adresse : au-delà, l'API répond 429. L'écran le dit
 * plutôt que d'afficher une erreur technique — un directeur qui s'y reprend à
 * deux fois ne doit pas croire que le site est cassé.
 */
export const deposerInscription = (demande: DemandeInscription) =>
  apiFetch<AccuseInscription>('/inscriptions', {
    method: 'POST',
    body: JSON.stringify(demande),
  });

export interface DebutInscription {
  contact_nom: string;
  telephone: string;
  consentement: boolean;
}

export interface AccuseDebut {
  recue_le: string;
  /**
   * À renvoyer à la seconde étape pour COMPLÉTER la demande commencée.
   *
   * SANS LUI, LA SECONDE ÉTAPE CRÉERAIT UN SECOND PROSPECT : le commercial
   * verrait deux lignes pour un seul directeur, et rappellerait quelqu'un qui
   * a déjà tout dit.
   */
  jeton_reprise: string;
}

/**
 * `POST /inscriptions/debut` — le nom et le téléphone, rien de plus.
 *
 * ENREGISTRE DÈS CETTE ÉTAPE, et c'est tout l'intérêt. Celui qui s'arrête là
 * laisse désormais une trace : le commercial la voit comme une inscription à
 * rattraper et rappelle. Avant, il ne restait rien.
 *
 * LE CONSENTEMENT EST EXIGÉ ICI, puisque c'est ici que le numéro est collecté
 * (RG09) — la maquette le plaçait à l'écran suivant, ce qui reviendrait à
 * conserver une donnée personnelle le temps de savoir si on en a le droit.
 */
export const commencerInscription = (debut: DebutInscription) =>
  apiFetch<AccuseDebut>('/inscriptions/debut', {
    method: 'POST',
    body: JSON.stringify(debut),
  });

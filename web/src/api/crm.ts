import { apiFetch } from './client';

/**
 * CRM commercial d'écoles360 — prospects, relances, commissions (RG17, RG18).
 *
 * UNE SEULE SÉRIE DE ROUTES POUR DEUX ÉCRANS. « CRM Clients » côté
 * administration et « Mes leads » côté commercial lisent les mêmes prospects :
 * c'est le serveur qui borne au portefeuille selon le rôle de la session. Le
 * front n'envoie donc aucun filtre de propriété — il ne saurait pas le faire
 * honnêtement, et un filtre côté client ne protège rien.
 */

export type StatutProspect =
  | 'nouveau'
  | 'a_contacter'
  | 'chaud'
  | 'relance'
  | 'transforme'
  | 'perdu';

export const LIBELLE_STATUT_PROSPECT: Record<StatutProspect, string> = {
  nouveau: 'Nouveau',
  a_contacter: 'À contacter',
  chaud: 'Chaud',
  relance: 'En relance',
  transforme: 'Transformé',
  perdu: 'Perdu',
};

export const TON_STATUT_PROSPECT: Record<StatutProspect, string> = {
  nouveau: '#1D3557',
  a_contacter: '#E9A23B',
  chaud: '#C42B38',
  relance: '#7B5BA6',
  transforme: '#1F7A45',
  perdu: '#9AA3AF',
};

export type StatutCommission = 'a_valider' | 'validee' | 'reglee';

export interface RelanceProspect {
  id: string;
  note: string | null;
  prevue_le: string | null;
  effectuee_le: string | null;
  commercial: { name: string } | null;
}

export interface Prospect {
  id: string;
  etablissement_nom: string;
  ville: string | null;
  type_vise: string | null;
  contact_nom: string;
  contact_fonction: string | null;
  telephone: string;
  email: string | null;
  formule_visee: string | null;
  message: string | null;
  source: 'formulaire' | 'telephone' | 'manuel';
  statut_pipeline: StatutProspect;
  cree_le: string;
  etablissement: { id: string; nom: string; slug: string; statut: string } | null;
  commercial: { id: string; name: string } | null;
  relances: RelanceProspect[];
}

export interface ColonnePipeline {
  statut: StatutProspect;
  prospects: Prospect[];
}

export interface IndicateursCrm {
  total: number;
  en_cours: number;
  transformes: number;
  perdus: number;
  /** `null` tant qu'aucun dossier n'est clos — 0 % affirmerait un échec. */
  taux_transformation: number | null;
  /** Prospects jamais ouverts — la pastille du menu « CRM Clients » (B-46). */
  nouveaux: number;
  relances_dues: number;
  commissions_a_valider: string;
  commissions_validees: string;
  commissions_reglees: string;
}

export interface RelanceDue {
  id: string;
  note: string | null;
  prevue_le: string;
  prospect: {
    id: string;
    etablissement_nom: string;
    contact_nom: string;
    telephone: string;
    statut_pipeline: StatutProspect;
  };
  commercial: { id: string; name: string } | null;
}

export interface CommissionCrm {
  id: string;
  taux_pct: string;
  montant_mad: string;
  statut: StatutCommission;
  validee_le: string | null;
  commercial: { id: string; name: string } | null;
  facture: {
    id: string;
    numero: string;
    total_ttc: string;
    statut_paiement: 'non_payee' | 'payee';
    emise_le: string;
    etablissement: { nom: string; slug: string };
  };
}

export interface CommercialAdmin {
  id: string;
  name: string;
  email: string;
  telephone: string | null;
  statut: 'actif' | 'suspendu';
  cree_le: string;
  /** Nul quand rien n'a été négocié : le compte suit alors le taux global. */
  commission_pct: number | null;
  /** Le taux qui s'applique réellement — propre, ou global à défaut. */
  commission_pct_effectif: number;
  prospects: number;
  transformes: number;
  perdus: number;
  relances_dues: number;
  commissions: number;
  commissions_mad: string;
  /**
   * TROIS ÉTATS, PAS UN SEUL TOTAL (RG18 : commission calculée à la
   * facturation, réglée seulement après validation Direction). Les additionner
   * masquerait ce que la Direction doit encore regarder.
   */
  commissions_a_valider_mad: string;
  commissions_validees_mad: string;
  commissions_reglees_mad: string;
  /** Vues de la page profil facturées à l'établissement (RG12). */
  ca_recherche_ht: string;
  ca_abonnements_ht: string;
  /** Sponsorings : la maquette n'a pas de colonne, le schéma connaît l'origine. */
  ca_autres_ht: string;
  ca_total_ht: string;
}

export const chargerIndicateursCrm = () => apiFetch<IndicateursCrm>('/crm/indicateurs');

export const chargerPipeline = () => apiFetch<ColonnePipeline[]>('/crm/pipeline');

export const chargerRelancesDues = () => apiFetch<RelanceDue[]>('/crm/relances');

export const chargerCommissions = () => apiFetch<CommissionCrm[]>('/crm/commissions');

/** « transformé » n'est pas posable ici : il se pose en créant la fiche. */
export const changerStatutProspect = (id: string, statut: StatutProspect) =>
  apiFetch<void>(`/crm/prospects/${id}/statut`, {
    method: 'PATCH',
    body: JSON.stringify({ statut }),
  });

export const ajouterRelance = (
  prospectId: string,
  saisie: { note?: string; prevue_le?: string; effectuee?: boolean },
) =>
  apiFetch<RelanceProspect>(`/crm/prospects/${prospectId}/relances`, {
    method: 'POST',
    body: JSON.stringify(saisie),
  });

export const effectuerRelance = (id: string) =>
  apiFetch<void>(`/crm/relances/${id}/effectuee`, { method: 'PATCH' });

// --- Réservé à la Direction (RG18) ------------------------------------------

export const chargerCommerciaux = () => apiFetch<CommercialAdmin[]>('/admin/commerciaux');

/** `null` rend le dossier au pot commun — un départ, par exemple. */
export const assignerProspect = (prospectId: string, commercialId: string | null) =>
  apiFetch<void>(`/admin/crm/prospects/${prospectId}/commercial`, {
    method: 'PATCH',
    body: JSON.stringify({ commercial_id: commercialId === null ? null : Number(commercialId) }),
  });

/**
 * Une inscription commencée au formulaire public et jamais terminée.
 *
 * UN NOM, UN TÉLÉPHONE, ET RIEN D'AUTRE — c'est tout ce que la personne a
 * laissé avant de s'arrêter. C'est aussi tout ce qu'il faut pour la rappeler.
 */
export interface InscriptionIncomplete {
  id: string;
  contact_nom: string;
  telephone: string;
  statut_pipeline: StatutProspect;
  cree_le: string;
  commercial: { id: string; name: string } | null;
}

/**
 * `GET /crm/inscriptions-incompletes`.
 *
 * SANS PORTÉE, contrairement au reste du CRM : ces prospects n'ont pas de
 * commercial attribué, et les borner au portefeuille de chacun reviendrait à
 * ne les montrer à personne. Celles de la dernière heure sont écartées par le
 * serveur — la personne est peut-être encore en train de remplir l'écran
 * suivant.
 */
export const chargerInscriptionsIncompletes = () =>
  apiFetch<InscriptionIncomplete[]>('/crm/inscriptions-incompletes');

/**
 * `POST /crm/inscriptions-incompletes/:id/prendre`.
 *
 * LE PREMIER QUI LA PREND LA GARDE : elle disparaît de la liste des autres
 * commerciaux et entre dans son portefeuille. Un 409 signifie qu'un collègue
 * vient de la prendre — l'écran le dit plutôt que de laisser croire à une
 * panne.
 */
export const prendreInscription = (id: string) =>
  apiFetch<void>(`/crm/inscriptions-incompletes/${id}/prendre`, { method: 'POST' });

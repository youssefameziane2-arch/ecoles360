import { apiFetch, apiFetchPage } from './client';
import type { EntreeAudit } from './audit';
import type { TypeEtablissement } from './etablissements';
import type { ChampsModifies, DemandeEspace, StatutDemande } from './espace';
import type { StatutProspect } from './crm';

/**
 * Back-office admin — livrable 11 §3.4.
 *
 * RÉSERVÉ AU SUPER ADMIN PAR DÉFAUT (RG25). Les routes que le secrétariat du
 * site atteint aussi, selon sa portée déléguée (RG05), le disent à leur
 * endroit : fiches et propositions, modération des avis, demandes de contact,
 * relecture du blog.
 */

export type StatutEtablissement = 'en_attente' | 'validee' | 'masquee' | 'suspendue';

/**
 * DEUX FAÇONS DE NE PAS ÊTRE EN LIGNE, et il ne faut pas les confondre
 * (tranché par le client, 7 octobre 2026) :
 *
 * - `masquee` — la fiche est **en cours de mise à jour**. Elle sort du site le
 *   temps des travaux et y revient. Ce n'est pas une sanction.
 * - `suspendue` — l'établissement est **retiré du site jusqu'à réactivation**.
 *
 * Les libellés le disent, parce que « Masquée » seul ne dit pas pourquoi, et
 * qu'un administrateur qui lit sa liste doit distinguer une fiche en travaux
 * d'une fiche sanctionnée sans avoir à ouvrir le journal.
 */
export const LIBELLE_STATUT: Record<StatutEtablissement, string> = {
  en_attente: 'En attente',
  validee: 'Publiée',
  masquee: 'En mise à jour',
  suspendue: 'Suspendue',
};

export interface EtablissementAdmin {
  id: string;
  nom: string;
  slug: string;
  type: TypeEtablissement;
  statut: StatutEtablissement;
  sponsorise: boolean;
  verifie: boolean;
  premium: boolean;
  cree_le: string;
  ville: { nom: string };
  proprietaire: { name: string; email: string } | null;
  /** Au plus un abonnement en cours — RG14. Vide tant que rien n'est encaissé. */
  abonnements: { formule: 'essai_gratuit' | 'mensuel' | 'annuel'; statut: string; echeance: string }[];
}

export interface PropositionAdmin {
  id: string;
  etablissement_id: string;
  champs_modifies: ChampsModifies;
  payload: Record<string, unknown> | null;
  proposee_le: string;
  etablissement: { id: string; nom: string; slug: string };
  auteur: { id: string; email: string };
}

export const chargerEtablissementsAdmin = (filtres: {
  statut?: StatutEtablissement;
  type?: TypeEtablissement;
}) => {
  const params = new URLSearchParams();
  if (filtres.statut) params.set('statut', filtres.statut);
  if (filtres.type) params.set('type', filtres.type);
  const query = params.toString();

  return apiFetch<EtablissementAdmin[]>(`/admin/etablissements${query ? `?${query}` : ''}`);
};

/** RG03 — répond 409 vers `validee` tant que l'abonnement n'est pas encaissé (RG14). */
export const changerStatutEtablissement = (id: string, statut: StatutEtablissement) =>
  apiFetch<void>(`/admin/etablissements/${id}/statut`, {
    method: 'PATCH',
    body: JSON.stringify({ statut }),
  });

/** RG13 — essai sans tarif ni facture, débloque la validation. */
export const activerEssaiGratuit = (id: string) =>
  apiFetch<void>(`/admin/etablissements/${id}/essai-gratuit`, { method: 'POST' });

export const basculerBadges = (
  id: string,
  badges: { sponsorise?: boolean; verifie?: boolean; premium?: boolean },
) =>
  apiFetch<void>(`/admin/etablissements/${id}/badges`, {
    method: 'PATCH',
    body: JSON.stringify(badges),
  });

export const chargerPropositionsAdmin = () =>
  apiFetch<PropositionAdmin[]>('/admin/propositions-fiche');

export const deciderProposition = (
  id: string,
  decision: { decision: 'validee' } | { decision: 'rejetee'; motif: string },
) =>
  apiFetch<void>(`/admin/propositions-fiche/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(decision),
  });

// ---------------------------------------------------------------------------
//  Création d'une fiche — livrable 11 §3.4
// ---------------------------------------------------------------------------

/** Familles de caractéristiques, telles que les nomme le schéma. */
export type CategorieCaracteristique =
  | 'niveau'
  | 'filiere'
  | 'langue'
  | 'activite'
  | 'matiere'
  | 'cursus'
  | 'domaine'
  | 'format';

export const LIBELLE_CATEGORIE: Record<CategorieCaracteristique, string> = {
  niveau: 'Niveaux',
  filiere: 'Filières',
  langue: 'Langues',
  activite: 'Activités',
  matiere: 'Matières',
  cursus: 'Cursus',
  domaine: 'Domaines',
  format: 'Formats',
};

export interface ReferentielEtablissements {
  villes: { id: string; nom: string; region: string | null }[];
  caracteristiques: { id: string; libelle: string; categorie: CategorieCaracteristique }[];
}

export interface NouvelEtablissement {
  nom: string;
  ville_id: number;
  type: TypeEtablissement;
  adresse?: string;
  quartier?: string;
  tel?: string;
  whatsapp?: string;
  email?: string;
  site_web?: string;
  description?: string;
  langues?: string;
  budget_min?: number;
  budget_max?: number;
  groupe?: string;
  caracteristiques?: number[];
}

export const chargerReferentielEtablissements = () =>
  apiFetch<ReferentielEtablissements>('/admin/etablissements/referentiel');

/** La fiche naît « en attente » (RG03) et sans propriétaire (RG04). */
export const creerEtablissement = (dto: NouvelEtablissement) =>
  apiFetch<{ id: string; nom: string; slug: string }>('/admin/etablissements', {
    method: 'POST',
    body: JSON.stringify(dto),
  });

// ---------------------------------------------------------------------------
//  Galerie photo
// ---------------------------------------------------------------------------

export interface PhotoAdmin {
  id: string;
  chemin: string;
  alt: string | null;
  ordre: number;
  poids: number | null;
}

/**
 * Chaque écriture rend la GALERIE ENTIÈRE, pas la seule photo touchée.
 *
 * Supprimer renumérote les suivantes, réordonner les déplace toutes : un
 * retour partiel obligerait l'écran à rejouer ces règles de son côté pour
 * rester juste, et à diverger le jour où elles changent.
 */
export const chargerPhotosAdmin = (etablissementId: string) =>
  apiFetch<PhotoAdmin[]>(`/admin/etablissements/${etablissementId}/photos`);

export const ajouterPhotos = (etablissementId: string, fichiers: File[]) => {
  const corps = new FormData();
  fichiers.forEach((fichier) => corps.append('photos', fichier));

  return apiFetch<PhotoAdmin[]>(`/admin/etablissements/${etablissementId}/photos`, {
    method: 'POST',
    body: corps,
  });
};

/** Garde la place dans la galerie et la légende — seul le fichier change. */
export const remplacerPhoto = (etablissementId: string, photoId: string, fichier: File) => {
  const corps = new FormData();
  corps.append('photo', fichier);

  return apiFetch<PhotoAdmin[]>(`/admin/etablissements/${etablissementId}/photos/${photoId}`, {
    method: 'PUT',
    body: corps,
  });
};

export const legenderPhoto = (etablissementId: string, photoId: string, alt: string) =>
  apiFetch<PhotoAdmin[]>(`/admin/etablissements/${etablissementId}/photos/${photoId}`, {
    method: 'PATCH',
    body: JSON.stringify({ alt }),
  });

export const supprimerPhoto = (etablissementId: string, photoId: string) =>
  apiFetch<PhotoAdmin[]>(`/admin/etablissements/${etablissementId}/photos/${photoId}`, {
    method: 'DELETE',
  });

/** La liste doit être COMPLÈTE : l'API répond 409 sinon. */
export const reordonnerPhotos = (etablissementId: string, ids: string[]) =>
  apiFetch<PhotoAdmin[]>(`/admin/etablissements/${etablissementId}/photos/ordre`, {
    method: 'PUT',
    body: JSON.stringify({ ids }),
  });

/** Une file qui attend une décision humaine — bloc « À traiter ». */
export interface FileATraiter {
  file: 'propositions' | 'avis' | 'articles';
  en_attente: number;
  /** Date de la plus ancienne en attente — nulle quand la file est vide. */
  plus_ancienne: string | null;
}

/** Nombre sur la fenêtre de 30 jours, et sur les 30 jours d'avant. */
export interface Comparaison {
  courant: number;
  precedent: number;
}

/** `GET /admin/tableau-de-bord` — maquette `isAdminDash`, un seul aller-retour. */
export interface TableauDeBordAdmin {
  fenetre_jours: number;
  activite: EntreeAudit[];
  a_traiter: FileATraiter[];
  visites: {
    vues_fiches: Comparaison;
    demandes: Comparaison;
    /** Sans comparaison : la table de traces n'a pas de passé avant sa migration. */
    recherches: number;
    vues_par_jour: { jour: string; vues: number }[];
  };
  top_etablissements: {
    id: string;
    nom: string;
    slug: string;
    type: TypeEtablissement;
    statut: StatutEtablissement;
    quartier: string | null;
    note_moy: string;
    nb_avis: number;
    ville: { nom: string };
    vues: number;
  }[];
  /** Les six étapes, toujours — même à zéro, pour que le graphique ne bouge pas. */
  pipeline: { etape: StatutProspect; total: number }[];
  dernieres_factures: {
    id: string;
    numero: string;
    objet: string;
    total_ttc: string;
    statut_paiement: StatutPaiement;
    emise_le: string;
    etablissement: { id: string; nom: string; slug: string };
  }[];
}

export const chargerTableauDeBordAdmin = () =>
  apiFetch<TableauDeBordAdmin>('/admin/tableau-de-bord');

/** Les quatre périodes de l'écran « Statistiques » — maquette `adStatPeriods`. */
export type PeriodeStatistiques = '7j' | '30j' | '90j' | '12m';

/** `GET /admin/statistiques` — maquette `isAdminStats`, un seul aller-retour. */
export interface StatistiquesAdmin {
  periode: PeriodeStatistiques;
  granularite: 'jour' | 'semaine' | 'mois';
  depuis: string;
  indicateurs: {
    vues_fiches: number;
    demandes: number;
    nouveaux_avis: number;
    recherches: number;
    /** Demandes ÷ recherches, en proportion. Nul quand il n'y a rien à diviser. */
    taux_transformation: number | null;
  };
  courbe: { debut: string; vues: number }[];
  vues_par_type: { type: TypeEtablissement; vues: number }[];
  top_etablissements: {
    id: string;
    nom: string;
    slug: string;
    type: TypeEtablissement;
    statut: StatutEtablissement;
    note_moy: string;
    nb_avis: number;
    ville: { nom: string; slug: string };
    vues: number;
    contacts: number;
  }[];
  recherches_par_ville: { nom: string; slug: string; recherches: number }[];
  options: { villes: { nom: string; slug: string }[] };
}

export const chargerStatistiquesAdmin = (filtres: {
  periode: PeriodeStatistiques;
  ville?: string;
  type?: TypeEtablissement;
}) => {
  const query = new URLSearchParams({ periode: filtres.periode });
  if (filtres.ville) query.set('ville', filtres.ville);
  if (filtres.type) query.set('type', filtres.type);

  return apiFetch<StatistiquesAdmin>(`/admin/statistiques?${query.toString()}`);
};

// ---------------------------------------------------------------------------
//  Secrétariat — comptes et portées déléguées (RG05, RG25)
// ---------------------------------------------------------------------------

export type PorteeDeleguee = 'fiches' | 'contacts' | 'avis' | 'blog';

export const LIBELLE_PORTEE: Record<PorteeDeleguee, string> = {
  fiches: 'Fiches',
  contacts: 'Demandes de contact',
  avis: 'Modération des avis',
  blog: 'Relecture du blog',
};

/**
 * Ce que chaque portée ouvre réellement — l'écran doit le dire, pas le
 * supposer.
 *
 * CHACUNE VAUT POUR TOUT LE SITE depuis le 13 octobre 2026, et les libellés le
 * disent mot pour mot. Ils parlaient auparavant de « la fiche » au singulier,
 * parce qu'un secrétariat était rattaché à une école ; le client a corrigé le
 * modèle, et laisser ces textes aurait fait accorder une permission en croyant
 * en donner une bien plus étroite.
 */
export const EFFET_PORTEE: Record<PorteeDeleguee, string> = {
  fiches: 'Corriger le profil et la galerie de TOUTES les fiches, et décider leurs modifications.',
  contacts: 'Lire les demandes de parents sur TOUTES les fiches, et les faire avancer.',
  avis: 'Publier ou rejeter TOUS les avis du site, et traiter les signalements.',
  // Approuver adopte au passage une catégorie inédite (B-50) : cette portée
  // enrichit le référentiel que toute la rédaction se verra proposer.
  blog: 'Relire les articles soumis, les approuver ou les refuser — et adopter leur catégorie.',
};

export interface CompteSecretariat {
  id: string;
  name: string;
  email: string;
  statut: 'actif' | 'suspendu';
  cree_le: string;
  portees: PorteeDeleguee[];
  accordees: { portee: PorteeDeleguee; accordee_le: string; accordeur: { name: string } }[];
}

export const chargerSecretariat = () => apiFetch<CompteSecretariat[]>('/admin/secretariat');

/** La ligne est conservée et datée : une portée se révoque, elle ne s'efface pas. */
export const basculerPortee = (id: string, portee: PorteeDeleguee, accordee: boolean) =>
  apiFetch<CompteSecretariat[]>(`/admin/secretariat/${id}/portee`, {
    method: 'PATCH',
    body: JSON.stringify({ portee, accordee }),
  });

/** Suspendre DÉTRUIT les sessions en cours (RG25) — l'accès tombe aussitôt. */
export const basculerStatutCompte = (id: string, suspendu: boolean) =>
  apiFetch<CompteSecretariat[]>(`/admin/secretariat/${id}/statut`, {
    method: 'PATCH',
    body: JSON.stringify({ suspendu }),
  });

/**
 * Supprime une fiche créée par erreur.
 *
 * Refusée en 409 dès qu'elle porte un historique — la cascade emporterait
 * des factures que la loi impose de garder (RG14). Pour retirer une école du
 * site sans rien perdre, c'est « Suspendre ».
 */
export const supprimerEtablissement = (id: string) =>
  apiFetch<void>(`/admin/etablissements/${id}`, { method: 'DELETE' });

// -----------------------------------------------------------------------------
//  Profil complet d'une fiche — les blocs que la création ne couvre pas
// -----------------------------------------------------------------------------

export interface ProfilEtablissement {
  id: string;
  nom: string;
  slug: string;
  statut: StatutEtablissement;
  description: string | null;
  projet_pedagogique: string | null;
  adresse: string | null;
  quartier: string | null;
  tel: string | null;
  whatsapp: string | null;
  email: string | null;
  site_web: string | null;
  langues: string | null;
  budget_min: number | null;
  budget_max: number | null;
  gamme_label: string | null;
  video_url: string | null;
  facilites: string[] | null;
  equipe: { nom: string; role: string; photo?: string }[] | null;
  faq: { q: string; r: string }[] | null;
  chiffres: { label: string; valeur: string }[] | null;
  horaires: Record<string, string> | null;
  socials: Record<string, string> | null;
  autres_projets: { type: string; nom: string; ville?: string; description?: string }[] | null;
  ville: { id: string; nom: string; slug: string };
  photos: { id: string; chemin: string; alt: string | null; ordre: number }[];
}

export const chargerProfilEtablissement = (id: string) =>
  apiFetch<ProfilEtablissement>(`/admin/etablissements/${id}/profil`);

/**
 * Écrit le profil, SANS PASSER PAR UNE PROPOSITION.
 *
 * La RG20 borne l'établissement — il propose, l'administration publie. Elle
 * ne dit pas que l'administration doive se proposer des modifications à
 * elle-même : elle est l'autorité de validation.
 */
export const ecrireProfilEtablissement = (id: string, profil: Record<string, unknown>) =>
  apiFetch<void>(`/admin/etablissements/${id}/profil`, {
    method: 'PUT',
    body: JSON.stringify(profil),
  });

// -----------------------------------------------------------------------------
//  Facturation — RG11, RG14, RG18
// -----------------------------------------------------------------------------

export type FormuleAbonnement = 'essai_gratuit' | 'mensuel' | 'annuel';
export type StatutPaiement = 'non_payee' | 'payee';
export type StatutCommission = 'a_valider' | 'validee' | 'reglee';

export const LIBELLE_FORMULE: Record<FormuleAbonnement, string> = {
  essai_gratuit: 'Essai gratuit',
  mensuel: 'Mensuel',
  annuel: 'Annuel',
};

export interface IndicateursFacturation {
  encaisse_ce_mois: string;
  factures_encaissees_ce_mois: number;
  en_attente: string;
  factures_en_attente: number;
  abonnements_actifs: number;
  echeances_sous_30_jours: number;
}

export interface CommissionFacture {
  id: string;
  taux_pct: string;
  montant_mad: string;
  statut: StatutCommission;
  commercial: { name: string } | null;
}

export interface FactureAdmin {
  id: string;
  numero: string;
  objet: string;
  montant_ht: string;
  tva: string;
  total_ttc: string;
  statut_paiement: StatutPaiement;
  emise_le: string;
  payee_le: string | null;
  etablissement: { id: string; nom: string; slug: string };
  abonnement: { formule: FormuleAbonnement; debut: string; echeance: string } | null;
  commissions: CommissionFacture[];
}

export const chargerIndicateursFacturation = () =>
  apiFetch<IndicateursFacturation>('/admin/facturation');

export const chargerFactures = (statut?: StatutPaiement) =>
  apiFetch<FactureAdmin[]>(`/admin/factures${statut ? `?statut=${statut}` : ''}`);

/** Le tarif vient de l'écran : il est propre à chaque client, aucun barème ne le fournit. */
export const ouvrirAbonnement = (
  etablissementId: string,
  saisie: { formule: 'mensuel' | 'annuel'; tarif_mad: number; remise_pct?: number },
) =>
  apiFetch<{ id: string }>(`/admin/etablissements/${etablissementId}/abonnement`, {
    method: 'POST',
    body: JSON.stringify(saisie),
  });

/** Le montant vient de l'abonnement, jamais de la requête. */
export const emettreFacture = (abonnementId: string, commission_pct?: number) =>
  apiFetch<FactureAdmin>(`/admin/abonnements/${abonnementId}/facture`, {
    method: 'POST',
    body: JSON.stringify(commission_pct === undefined ? {} : { commission_pct }),
  });

/** C'est l'encaissement, et lui seul, qui lève la condition de la RG14. */
export const encaisserFacture = (factureId: string) =>
  apiFetch<void>(`/admin/factures/${factureId}/encaissement`, { method: 'PATCH' });

export interface AbonnementAdmin {
  id: string;
  formule: FormuleAbonnement;
  tarif_mad: string | null;
  remise_pct: string | null;
  debut: string;
  echeance: string;
  statut: 'essai' | 'actif' | 'expire' | 'resilie';
  /**
   * Ce qu'une facture porterait — calculé par le serveur, jamais par l'écran.
   *
   * Nul sur un essai gratuit, qui n'a pas de tarif et ne se facture pas
   * (RG13).
   */
  apercu: {
    base_ht: string;
    remise_pct: number;
    remise_mad: string;
    montant_ht: string;
    tva_pct: number;
    tva: string;
    total_ttc: string;
  } | null;
  factures: { id: string; numero: string; total_ttc: string; statut_paiement: StatutPaiement }[];
}

export const chargerAbonnements = (etablissementId: string) =>
  apiFetch<AbonnementAdmin[]>(`/admin/etablissements/${etablissementId}/abonnements`);

// ---------------------------------------------------------------------------
//  Paiement à la vue — RG12
// ---------------------------------------------------------------------------

/**
 * Un contrat au paiement à la vue, mois par mois.
 *
 * UNE LIGNE PAR PÉRIODE, et toutes sont rendues : le mois en cours pour son
 * compteur, les précédents pour savoir lesquels restent à facturer. Ne montrer
 * que le mois courant cacherait une créance d'un mois oublié.
 */
export interface PaiementVueAdmin {
  id: string;
  prix_unitaire_mad: string;
  plafond_mensuel: number;
  /** « AAAA-MM ». */
  periode: string;
  compteur_mois_courant: number;
  statut: 'actif' | 'suspendu';
  periode_courante: boolean;
  /** Le compteur borné au plafond — ce qui sera réellement facturé (RG12). */
  vues_facturables: number;
  apercu: {
    base_ht: string;
    remise_pct: number;
    remise_mad: string;
    montant_ht: string;
    tva_pct: number;
    tva: string;
    total_ttc: string;
  };
  factures: { id: string; numero: string; total_ttc: string; statut_paiement: StatutPaiement }[];
}

export const chargerPaiementsVue = (etablissementId: string) =>
  apiFetch<PaiementVueAdmin[]>(`/admin/etablissements/${etablissementId}/paiements-vue`);

/** Le prix ne peut pas descendre sous `plancher_vue_mad` — vérifié au serveur. */
export const ouvrirPaiementVue = (
  etablissementId: string,
  saisie: { prix_unitaire_mad: number; plafond_mensuel: number },
) =>
  apiFetch<PaiementVueAdmin>(`/admin/etablissements/${etablissementId}/paiement-vue`, {
    method: 'POST',
    body: JSON.stringify(saisie),
  });

/** Le comptage s'arrête ; les vues déjà comptées restent dues. */
export const suspendrePaiementVue = (etablissementId: string) =>
  apiFetch<void>(`/admin/etablissements/${etablissementId}/paiement-vue`, { method: 'DELETE' });

/** Le nombre de vues vient du compteur, borné au plafond — jamais de la requête. */
export const facturerVues = (paiementVueId: string, commission_pct?: number) =>
  apiFetch<FactureAdmin>(`/admin/paiements-vue/${paiementVueId}/facture`, {
    method: 'POST',
    body: JSON.stringify(commission_pct === undefined ? {} : { commission_pct }),
  });

// ---------------------------------------------------------------------------
//  Demandes de contact du site — portée `contacts` (RG05, RG09)
// ---------------------------------------------------------------------------

/**
 * Une demande de contact, vue depuis le back-office.
 *
 * MÊME LIGNE QUE CÔTÉ ÉTABLISSEMENT, avec le nom de l'école en plus : la file
 * mélange ici toutes les fiches, et sans lui on ne saurait pas qui rappeler.
 */
export interface DemandeDuSite extends DemandeEspace {
  etablissement: { id: string; nom: string; slug: string };
}

export const chargerDemandesDuSite = (page = 1) =>
  apiFetchPage<DemandeDuSite>(`/admin/demandes?page=${page}`);

export const avancerDemandeDuSite = (id: string, statut: StatutDemande) =>
  apiFetch<void>(`/admin/demandes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ statut }),
  });

// ---------------------------------------------------------------------------
//  Paramètres de facturation — constantes globales, réservées au superadmin
// ---------------------------------------------------------------------------

export interface ParametreFacturation {
  cle: string;
  valeur: string;
  libelle: string;
  maj_le: string | null;
}

/**
 * LES DEUX PLANCHERS, dont l'écran « Commerciaux » porte sa propre carte.
 *
 * Ils vivent avec les autres constantes parce que seule l'administration les
 * déplace — c'est une décision de politique commerciale, pas un réglage de
 * vendeur, et la route d'écriture est déjà réservée au `superadmin`.
 */
export const PLANCHER_ABONNEMENT = 'plancher_abonnement_mad';
export const PLANCHER_VUE = 'plancher_vue_mad';

/**
 * DEUX ÉCRANS LES LISENT DÉSORMAIS — « Paramètres de facturation » et la carte
 * « Planchers de tarification » de « Commerciaux ». Ils partagent donc la même
 * clé de cache : poser une valeur d'un côté doit la montrer de l'autre.
 */
export const CLE_CACHE_PARAMETRES = ['admin', 'parametres-facturation'] as const;

export const chargerParametresFacturation = () =>
  apiFetch<ParametreFacturation[]>('/admin/parametres-facturation');

export const enregistrerParametreFacturation = (cle: string, valeur: string) =>
  apiFetch<void>(`/admin/parametres-facturation/${cle}`, {
    method: 'PUT',
    body: JSON.stringify({ valeur }),
  });

// ---------------------------------------------------------------------------
//  Création de compte — RG25
// ---------------------------------------------------------------------------

export interface CompteCree {
  id: string;
  email: string;
  name: string;
  /**
   * RENDU UNE SEULE FOIS, et par le serveur seul. Il n'est stocké nulle part
   * en clair — ni en base, qui n'en garde qu'un hachage Argon2id, ni au
   * journal d'audit. Recharger l'écran ne le retrouvera pas : c'est à
   * l'administrateur de le transmettre à son titulaire.
   */
  mot_de_passe: string;
}

export interface NouveauCompte {
  email: string;
  nom: string;
  role: 'secretariat' | 'commercial';
  telephone?: string;
}

export const creerCompte = (compte: NouveauCompte) =>
  apiFetch<CompteCree>('/admin/comptes', { method: 'POST', body: JSON.stringify(compte) });

/** Les sessions en cours du titulaire sont détruites (RG25). */
export const reinitialiserMotDePasse = (id: string) =>
  apiFetch<{ id: string; email: string; nom: string; mot_de_passe: string }>(
    `/admin/comptes/${id}/mot-de-passe`,
    { method: 'POST' },
  );

/**
 * Ce qu'un compte de personnel laisse corriger — bouton « Modifier ».
 *
 * NI RÔLE NI STATUT NI MOT DE PASSE : chacun a son geste. `null` sur le
 * téléphone ou le taux les retire ; un champ ABSENT n'est pas un champ vidé,
 * et c'est bien un `PATCH`.
 */
export interface ModificationCompte {
  email?: string;
  nom?: string;
  telephone?: string | null;
  /** Commercial seulement. `null` ramène le compte au taux global (RG18). */
  commission_pct?: number | null;
}

export const modifierCompte = (id: string, modification: ModificationCompte) =>
  apiFetch<{ id: string; email: string; nom: string }>(`/admin/comptes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(modification),
  });

/**
 * Suspend ou réactive n'importe quel compte de personnel (RG25).
 *
 * DISTINCTE DE `basculerStatutCompte`, qui rend la liste du secrétariat : ici
 * rien ne revient, et l'écran recharge ce qu'il affiche. L'écran
 * « Commerciaux » n'a pas de liste de portées à reposer.
 */
export const basculerStatutPersonnel = (id: string, suspendu: boolean) =>
  apiFetch<void>(`/admin/comptes/${id}/statut`, {
    method: 'PATCH',
    body: JSON.stringify({ suspendu }),
  });

/**
 * Supprime un compte créé par erreur.
 *
 * REFUSÉE EN 409 dès que le compte porte des commissions, des relances, des
 * propositions ou une fiche : son historique doit rester rattaché à
 * quelqu'un. Le message dit alors de le suspendre, et l'écran l'affiche tel
 * quel — il n'a rien à reformuler.
 */
export const supprimerCompte = (id: string) =>
  apiFetch<void>(`/admin/comptes/${id}`, { method: 'DELETE' });

// ---------------------------------------------------------------------------
//  Explorateur de base — lecture seule, six tables
// ---------------------------------------------------------------------------

export interface TableConsultable {
  cle: string;
  libelle: string;
  /** Colonnes choisies une par une côté serveur — jamais `SELECT *`. */
  colonnes: string[];
}

export const chargerCatalogueBase = () => apiFetch<TableConsultable[]>('/admin/base');

/** 422 si la table n'est pas dans la liste fermée — aucun nom arbitraire. */
export const chargerTableBase = (table: string, page: number) =>
  apiFetchPage<Record<string, unknown>>(`/admin/base/${table}?page=${page}`);

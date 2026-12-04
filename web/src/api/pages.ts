import { apiFetch } from './client';

/** Pages éditoriales pilotées depuis le back-office — livrable 11 §3.7. */

export interface ValeurAPropos {
  titre: string;
  texte: string;
}

/** `texte` : paragraphes séparés par une ligne vide. */
export interface EngagementAPropos {
  titre: string;
  texte: string;
}

export interface MembreEquipe {
  nom: string;
  role: string;
}

export interface CoordonneesAPropos {
  email: string;
  telephone: string;
  adresse: string;
  whatsapp?: string;
  horaires?: string;
}

export interface BlocsAPropos {
  accroche: string;
  mission: string;
  /** Paragraphes séparés par une ligne vide. */
  histoire: string;
  valeurs: ValeurAPropos[];
  engagements: EngagementAPropos[];
  equipe: MembreEquipe[];
  coordonnees: CoordonneesAPropos;
}

export interface PageAPropos {
  cle: 'a-propos';
  titre: string;
  /**
   * PARTIELLE PAR PRUDENCE : une base semée avant l'ajout d'un bloc peut ne pas
   * le porter encore. L'écran masque ce qui manque au lieu de planter.
   */
  blocs: Partial<BlocsAPropos>;
  modifiee_le: string | null;
}

export const chargerPageAPropos = () => apiFetch<PageAPropos>('/contenu/pages/a-propos');

/** La page entière : un bloc absent du corps disparaît du site. */
export const publierPageAPropos = (page: { titre: string; blocs: BlocsAPropos }) =>
  apiFetch<PageAPropos>('/admin/pages/a-propos', { method: 'PUT', body: JSON.stringify(page) });

/** Découpe un texte en paragraphes — une ligne vide les sépare. */
export const paragraphes = (texte: string | undefined) =>
  (texte ?? '')
    .split(/\n\s*\n/)
    .map((paragraphe) => paragraphe.trim())
    .filter(Boolean);

// -----------------------------------------------------------------------------
//  Pages légales — loi 09-08 (RG09)
// -----------------------------------------------------------------------------

export const CLES_LEGALES = ['mentions-legales', 'confidentialite', 'cookies'] as const;

export type CleLegale = (typeof CLES_LEGALES)[number];

export interface SectionLegale {
  titre: string;
  corps: string;
}

export interface PageLegale {
  cle: CleLegale;
  titre: string;
  blocs: { sections?: SectionLegale[] };
  modifiee_le: string | null;
}

export const chargerPageLegale = (cle: CleLegale) => apiFetch<PageLegale>(`/contenu/pages/${cle}`);

/** La page entière : une section absente du corps disparaît du site. */
export const publierPageLegale = (
  cle: CleLegale,
  page: { titre: string; sections: SectionLegale[] },
) =>
  apiFetch<PageLegale>(`/admin/pages/legales/${cle}`, {
    method: 'PUT',
    body: JSON.stringify(page),
  });

/**
 * Le semis pose le plan des rubriques, jamais le texte : il marque chaque
 * section d'un `[à compléter …]`. Ce test dit qu'une page n'est pas prête à
 * partir en ligne — l'écran d'administration s'en sert pour le signaler.
 */
export const aCompleter = (page: PageLegale | undefined) =>
  (page?.blocs.sections ?? []).some((section) => section.corps.includes('[à compléter'));

// -----------------------------------------------------------------------------
//  Page « Inscrire mon établissement » — la page qui vend
// -----------------------------------------------------------------------------

export interface AvantageInscription {
  titre: string;
  texte: string;
  /** Icône du jeu du design system ; rabattue si le nom est inconnu. */
  icone?: string;
}

export interface EtapeInscription {
  titre: string;
  texte: string;
}

export interface ChiffreInscription {
  valeur: string;
  libelle: string;
}

export interface TemoignageInscription {
  nom: string;
  fonction: string;
  texte: string;
}

export interface QuestionInscription {
  question: string;
  reponse: string;
}

export interface BlocsInscription {
  accroche: string;
  sous_titre: string;
  avantages: AvantageInscription[];
  etapes: EtapeInscription[];
  chiffres: ChiffreInscription[];
  temoignages: TemoignageInscription[];
  faq: QuestionInscription[];
}

export interface PageInscription {
  cle: 'inscription';
  titre: string;
  /**
   * PARTIELLE PAR PRUDENCE, comme « À propos » : une base semée avant l'ajout
   * d'un bloc ne le porte pas encore. Chaque section se masque d'elle-même
   * plutôt que de planter sur un tableau absent.
   */
  blocs: Partial<BlocsInscription>;
  modifiee_le: string | null;
}

export const chargerPageInscription = () => apiFetch<PageInscription>('/contenu/pages/inscription');

/** La page entière : une liste vidée disparaît du site. */
export const publierPageInscription = (page: { titre: string; blocs: BlocsInscription }) =>
  apiFetch<PageInscription>('/admin/pages/inscription', {
    method: 'PUT',
    body: JSON.stringify(page),
  });

// -----------------------------------------------------------------------------
//  Pied de page — servi sur CHAQUE page publique
// -----------------------------------------------------------------------------

/** Les six plateformes de la maquette, dans son ordre. */
export const PLATEFORMES = [
  { valeur: 'facebook', libelle: 'Facebook', icone: 'users' },
  { valeur: 'instagram', libelle: 'Instagram', icone: 'heart' },
  { valeur: 'linkedin', libelle: 'LinkedIn', icone: 'briefcase' },
  { valeur: 'youtube', libelle: 'YouTube', icone: 'eye' },
  { valeur: 'tiktok', libelle: 'TikTok', icone: 'star' },
  { valeur: 'web', libelle: 'Site web', icone: 'globe' },
] as const;

export type Plateforme = (typeof PLATEFORMES)[number]['valeur'];

export interface ReseauSocial {
  plateforme: Plateforme;
  url: string;
  libelle?: string;
}

export interface BlocsPiedDePage {
  signature: string;
  reseaux: ReseauSocial[];
}

export interface PiedDePageCms {
  cle: 'pied-de-page';
  titre: string;
  blocs: Partial<BlocsPiedDePage>;
  modifiee_le: string | null;
}

export const chargerPiedDePage = () => apiFetch<PiedDePageCms>('/contenu/pages/pied-de-page');

export const publierPiedDePage = (page: { titre: string; blocs: BlocsPiedDePage }) =>
  apiFetch<PiedDePageCms>('/admin/pages/pied-de-page', {
    method: 'PUT',
    body: JSON.stringify(page),
  });

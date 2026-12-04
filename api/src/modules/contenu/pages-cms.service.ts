import { HttpStatus, Injectable } from '@nestjs/common';
import { AuditService } from '../../common/audit/audit.service';
import { AppException, ERROR_CODES } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma, RoleCode } from '../../generated/prisma';
import type { PageAProposDto } from './dto/page-a-propos.dto';
import type { PageInscriptionDto } from './dto/page-inscription.dto';
import type { PiedDePageDto } from './dto/pied-de-page.dto';
import type { PageLegaleDto } from './dto/page-legale.dto';

export const CLE_A_PROPOS = 'a-propos';
export const CLE_INSCRIPTION = 'inscription';
export const CLE_PIED_DE_PAGE = 'pied-de-page';

/**
 * Les trois pages légales — loi 09-08 (RG09).
 *
 * LA LISTE EST CLOSE, et c'est tout l'intérêt de la déclarer ici. La route
 * d'édition prend la clé dans l'URL : sans cette borne, un `PUT` sur
 * `/admin/pages/legales/a-propos` écraserait « À propos » avec une forme de
 * blocs que son écran ne sait pas lire, et la page publique se viderait.
 */
export const CLES_LEGALES = ['mentions-legales', 'confidentialite', 'cookies'] as const;

export type CleLegale = (typeof CLES_LEGALES)[number];

export const TITRES_LEGAUX: Record<CleLegale, string> = {
  'mentions-legales': 'Mentions légales',
  confidentialite: 'Politique de confidentialité',
  cookies: 'Gestion des cookies',
};

/**
 * Pages éditoriales pilotées depuis le back-office — livrable 11 §3.7.
 *
 * LE TEXTE D'UNE PAGE VIT EN BASE, PAS DANS LE COMPOSANT. Écrit en dur dans
 * le front, il y avait deux vérités pour la même page, dont une seule
 * modifiable par le client ; c'est celle du code qui s'affichait.
 */
@Injectable()
export class PagesCmsService {
  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Lecture publique.
   *
   * SANS `modifiee_par` : c'est l'identifiant d'un compte d'administration,
   * rien qu'un visiteur ait à connaître. La date suffit à dire que la page
   * vit.
   */
  async lire(cle: string) {
    const page = await this.db.pageCms.findUnique({
      where: { cle },
      select: { cle: true, titre: true, blocs: true, modifiee_le: true },
    });

    if (!page) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESSOURCE_INTROUVABLE,
        "Cette page n'existe pas.",
      );
    }

    return page;
  }

  /**
   * Remplace le contenu de la page « À propos » — RG15, RG26.
   *
   * LA PAGE ENTIÈRE, PAS UN FRAGMENT : l'écran envoie tous les blocs. Une
   * fusion côté serveur laisserait survivre un bloc que l'administrateur
   * vient de vider, et ce qui s'afficherait ne serait plus ce qu'il a relu.
   *
   * La trace garde l'avant ET l'après : c'est un texte public qui engage la
   * plateforme — « les avis sont relus », « nous ne revendons pas vos
   * données » — et il faut pouvoir dire ce qu'il disait avant.
   */
  async modifierAPropos(dto: PageAProposDto, adminId: bigint) {
    return this.remplacer(CLE_A_PROPOS, dto.titre, versBlocs(dto), adminId, '« À propos »');
  }

  /**
   * Remplace la page « Inscrire mon établissement » — RG15.
   *
   * C'EST LA PAGE QUI VEND. Témoignages de directeurs, chiffres de résultats,
   * FAQ : tout cela était écrit en dur dans le composant, donc hors de portée
   * du client et impossible à corriger sans livraison. Or ce sont exactement
   * les contenus qui vieillissent — un directeur qui a changé d'établissement,
   * un nombre de parents qui n'est plus vrai —, et un argument commercial faux
   * coûte plus cher que pas d'argument du tout.
   */
  async modifierInscription(dto: PageInscriptionDto, adminId: bigint) {
    const { blocs } = dto;

    return this.remplacer(
      CLE_INSCRIPTION,
      dto.titre,
      {
        accroche: blocs.accroche,
        sous_titre: blocs.sous_titre,
        avantages: blocs.avantages.map(({ titre, texte, icone }) => ({
          titre,
          texte,
          ...(icone ? { icone } : {}),
        })),
        etapes: blocs.etapes.map(({ titre, texte }) => ({ titre, texte })),
        chiffres: blocs.chiffres.map(({ valeur, libelle }) => ({ valeur, libelle })),
        temoignages: blocs.temoignages.map(({ nom, fonction, texte }) => ({
          nom,
          fonction,
          texte,
        })),
        faq: blocs.faq.map(({ question, reponse }) => ({ question, reponse })),
      },
      adminId,
      '« Inscrire mon établissement »',
    );
  }

  /**
   * Remplace le pied de page — RG15.
   *
   * CES LIENS SONT SERVIS SUR CHAQUE PAGE PUBLIQUE, ce qui en fait le contenu
   * le plus exposé du site. Leur validation est donc la même que celle des
   * réseaux d'un établissement : plateformes d'une liste close, adresses
   * analysées par `new URL` et bornées à http(s).
   */
  async modifierPiedDePage(dto: PiedDePageDto, adminId: bigint) {
    return this.remplacer(
      CLE_PIED_DE_PAGE,
      dto.titre,
      {
        signature: dto.blocs.signature,
        reseaux: dto.blocs.reseaux.map(({ plateforme, url, libelle }) => ({
          plateforme,
          url,
          ...(libelle ? { libelle } : {}),
        })),
      },
      adminId,
      'Le pied de page',
    );
  }

  /**
   * Le tronc commun des cinq écritures — remplacement, trace, et refus si la
   * page n'a pas été semée.
   *
   * EXTRAIT APRÈS COUP, quand il a fallu en ajouter deux. Les trois premières
   * méthodes recopiaient quarante lignes identiques ; la quatrième aurait
   * figé cette duplication, et la cinquième l'aurait rendue définitive. Ce
   * qui change d'une page à l'autre tient en deux arguments : sa clé et la
   * forme de ses blocs.
   *
   * LA TRACE GARDE L'AVANT ET L'APRÈS. Ce sont des textes publics qui engagent
   * la plateforme — « les avis sont relus », « 85 000 parents chaque mois » —
   * et il faut pouvoir dire ce qu'ils disaient avant.
   */
  private async remplacer(
    cle: string,
    titre: string,
    blocs: Prisma.InputJsonObject,
    adminId: bigint,
    libelle: string,
  ) {
    return this.db.$transaction(async (tx) => {
      const avant = await tx.pageCms.findUnique({
        where: { cle },
        select: { id: true, titre: true, blocs: true },
      });

      if (!avant) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          ERROR_CODES.RESSOURCE_INTROUVABLE,
          `${libelle} n’existe pas encore : relancez le semis des référentiels.`,
        );
      }

      const page = await tx.pageCms.update({
        where: { cle },
        data: { titre, blocs, modifiee_par: adminId, modifiee_le: new Date() },
        select: { cle: true, titre: true, blocs: true, modifiee_le: true },
      });

      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: 'page_cms.modifiee',
        cibleType: 'page_cms',
        cibleId: avant.id,
        details: {
          cle,
          avant: { titre: avant.titre, blocs: avant.blocs },
          apres: { titre: page.titre, blocs: page.blocs },
        },
      });

      return page;
    });
  }

  /**
   * Remplace une page légale — RG09, RG15.
   *
   * MÊME TRACE QUE « À PROPOS », ET POUR UNE RAISON PLUS FORTE ENCORE : ces
   * trois textes engagent l'éditeur du site devant la loi 09-08. Le jour où
   * l'on demande ce que la politique de confidentialité disait à telle date,
   * la réponse doit exister — le journal garde l'avant et l'après.
   */
  async modifierPageLegale(cle: CleLegale, dto: PageLegaleDto, adminId: bigint) {
    return this.remplacer(
      cle,
      dto.titre,
      { sections: dto.sections.map(({ titre, corps }) => ({ titre, corps })) },
      adminId,
      'Cette page légale',
    );
  }
}

/**
 * Recopie champ à champ, plutôt que de passer le DTO tel quel.
 *
 * Le DTO validé est une instance de classe : la recopie garantit que ce qui
 * part en base est exactement ce que les classes déclarent, et qu'un champ
 * facultatif vide n'y laisse pas une clé à `undefined`.
 */
function versBlocs({ blocs }: PageAProposDto): Prisma.InputJsonObject {
  const { coordonnees } = blocs;

  return {
    accroche: blocs.accroche,
    mission: blocs.mission,
    histoire: blocs.histoire,
    valeurs: blocs.valeurs.map(({ titre, texte }) => ({ titre, texte })),
    engagements: blocs.engagements.map(({ titre, texte }) => ({ titre, texte })),
    equipe: blocs.equipe.map(({ nom, role }) => ({ nom, role })),
    coordonnees: {
      email: coordonnees.email,
      telephone: coordonnees.telephone,
      adresse: coordonnees.adresse,
      ...(coordonnees.whatsapp ? { whatsapp: coordonnees.whatsapp } : {}),
      ...(coordonnees.horaires ? { horaires: coordonnees.horaires } : {}),
    },
  };
}

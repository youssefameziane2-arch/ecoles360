import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ParametresFacturationService } from '../admin/parametres-facturation.service';
import { CommissionStatut, ProspectStatut, RoleCode, type Prisma } from '../../generated/prisma';

/** Les six colonnes du pipeline, dans l'ordre où elles se parcourent (RG17). */
export const COLONNES_PIPELINE = [
  ProspectStatut.nouveau,
  ProspectStatut.a_contacter,
  ProspectStatut.chaud,
  ProspectStatut.relance,
  ProspectStatut.transforme,
  ProspectStatut.perdu,
] as const;

const SELECTION_PROSPECT = {
  id: true,
  etablissement_nom: true,
  ville: true,
  type_vise: true,
  contact_nom: true,
  contact_fonction: true,
  telephone: true,
  email: true,
  formule_visee: true,
  message: true,
  source: true,
  statut_pipeline: true,
  complete_le: true,
  cree_le: true,
  etablissement: { select: { id: true, nom: true, slug: true, statut: true } },
  commercial: { select: { id: true, name: true } },
  relances: {
    orderBy: { id: 'desc' },
    take: 5,
    select: {
      id: true,
      note: true,
      prevue_le: true,
      effectuee_le: true,
      commercial: { select: { name: true } },
    },
  },
} as const;

/**
 * Lecture du CRM — écrans `isAdminCrm` et `isCrm`.
 *
 * SÉPARÉ DE `CrmService`, QUI ÉCRIT. Un écran de consultation ne doit pas
 * pouvoir, par un import malheureux, réassigner un prospect — donc déplacer
 * une commission.
 *
 * LA PORTÉE EST UN PARAMÈTRE, PAS UNE SUPPOSITION. Chaque méthode reçoit le
 * commercial dont on veut le portefeuille, ou `null` pour tout voir. Le
 * contrôleur le dérive du rôle ; le service ne devine jamais.
 */
@Injectable()
export class CrmLectureService {
  constructor(
    private readonly db: PrismaService,
    // LE TAUX GLOBAL EST UN DÉFAUT D'AFFICHAGE, pas un calcul : l'écran
    // « Commerciaux » montre quel taux s'applique à qui, et un compte sans
    // taux propre suit celui-là.
    private readonly parametres: ParametresFacturationService,
  ) {}

  /** Le pipeline, colonne par colonne. */
  async pipeline(commercialId: bigint | null) {
    const where = commercialId === null ? {} : { commercial_id: commercialId };

    const prospects = await this.db.prospect.findMany({
      where,
      orderBy: { cree_le: 'desc' },
      select: SELECTION_PROSPECT,
    });

    return COLONNES_PIPELINE.map((statut) => ({
      statut,
      prospects: prospects.filter((p) => p.statut_pipeline === statut),
    }));
  }

  /**
   * Les indicateurs de l'en-tête.
   *
   * LE TAUX DE TRANSFORMATION SE CALCULE SUR LES DOSSIERS CLOS, pas sur tout
   * le portefeuille : compter les prospects encore en cours comme des échecs
   * ferait baisser le taux à mesure qu'on prospecte, ce qui punirait
   * exactement le comportement qu'on veut encourager.
   */
  async indicateurs(commercialId: bigint | null) {
    const where = commercialId === null ? {} : { commercial_id: commercialId };

    const [parStatut, relancesDues, commissions] = await Promise.all([
      this.db.prospect.groupBy({ by: ['statut_pipeline'], where, _count: true }),
      this.db.relance.count({
        where: {
          effectuee_le: null,
          prevue_le: { lte: new Date() },
          ...(commercialId === null ? {} : { commercial_id: commercialId }),
        },
      }),
      this.db.commission.groupBy({
        by: ['statut'],
        where: commercialId === null ? {} : { commercial_id: commercialId },
        _count: true,
        _sum: { montant_mad: true },
      }),
    ]);

    const compte = (statut: ProspectStatut) =>
      parStatut.find((ligne) => ligne.statut_pipeline === statut)?._count ?? 0;

    const transformes = compte(ProspectStatut.transforme);
    const perdus = compte(ProspectStatut.perdu);
    const clos = transformes + perdus;

    const montant = (statut: CommissionStatut) =>
      (commissions.find((ligne) => ligne.statut === statut)?._sum.montant_mad ?? 0).toString();

    return {
      total: parStatut.reduce((somme, ligne) => somme + ligne._count, 0),
      /**
       * CE QUI VIENT D'ARRIVER ET QUE PERSONNE N'A ENCORE VU.
       *
       * Le formulaire public dépose un prospect en `nouveau` (B-46), et aucun
       * courriel ne prévient qui que ce soit — il n'y a pas d'envoi d'e-mail
       * dans le projet. Ce compteur est, pour l'instant, le seul signal : il
       * s'affiche sur l'entrée « CRM Clients » de la navigation, de sorte
       * qu'une demande déposée un vendredi soir se voie sans ouvrir l'écran.
       */
      nouveaux: compte(ProspectStatut.nouveau),
      en_cours: COLONNES_PIPELINE.filter(
        (s) => s !== ProspectStatut.transforme && s !== ProspectStatut.perdu,
      ).reduce((somme, s) => somme + compte(s), 0),
      transformes,
      perdus,
      // `null` plutôt que 0 quand aucun dossier n'est clos : un taux de 0 %
      // affirmerait un échec là où il n'y a encore aucune mesure.
      taux_transformation: clos === 0 ? null : Math.round((transformes / clos) * 100),
      relances_dues: relancesDues,
      commissions_a_valider: montant(CommissionStatut.a_valider),
      commissions_validees: montant(CommissionStatut.validee),
      commissions_reglees: montant(CommissionStatut.reglee),
    };
  }

  /** Les relances à faire, les plus anciennes d'abord — l'agenda du commercial. */
  /**
   * MALGRÉ SON NOM, ELLE REND TOUTES LES RELANCES NON FAITES — pas seulement
   * celles dont la date est passée. C'est voulu : l'agenda du commercial en a
   * besoin pour poser son calendrier du mois, et distinguer « en retard » de
   * « à venir » est une affaire d'affichage, que l'écran tranche avec la date
   * du jour. Le compteur `relances_dues` des indicateurs, lui, filtre bien sur
   * `prevue_le <= maintenant` : les deux ne comptent pas la même chose.
   */
  async relancesDues(commercialId: bigint | null) {
    return this.db.relance.findMany({
      where: {
        effectuee_le: null,
        prevue_le: { not: null },
        ...(commercialId === null ? {} : { commercial_id: commercialId }),
      },
      orderBy: { prevue_le: 'asc' },
      take: 100,
      select: {
        id: true,
        note: true,
        prevue_le: true,
        prospect: {
          select: {
            id: true,
            etablissement_nom: true,
            contact_nom: true,
            telephone: true,
            statut_pipeline: true,
          },
        },
        commercial: { select: { id: true, name: true } },
      },
    });
  }

  /** Les commissions d'un commercial, ou de tous — écran « Transferts & commissions ». */
  async commissions(commercialId: bigint | null) {
    return this.db.commission.findMany({
      where: commercialId === null ? {} : { commercial_id: commercialId },
      orderBy: { id: 'desc' },
      take: 200,
      select: {
        id: true,
        taux_pct: true,
        montant_mad: true,
        statut: true,
        validee_le: true,
        commercial: { select: { id: true, name: true } },
        facture: {
          select: {
            id: true,
            numero: true,
            total_ttc: true,
            statut_paiement: true,
            emise_le: true,
            etablissement: { select: { nom: true, slug: true } },
          },
        },
      },
    });
  }

  /**
   * Les commerciaux et leur portefeuille — écran `isAdminCommerciaux`.
   *
   * LES COMPTES SUSPENDUS Y FIGURENT. Un commercial suspendu garde ses
   * prospects et ses commissions : les masquer ferait disparaître des
   * dossiers du décompte, et de l'argent dû de la liste des choses à payer.
   */
  async commerciaux() {
    const [comptes, tauxGlobal] = await Promise.all([
      this.db.user.findMany({
        where: { role: { code: RoleCode.commercial } },
        orderBy: [{ statut: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          email: true,
          telephone: true,
          statut: true,
          commission_pct: true,
          cree_le: true,
        },
      }),
      this.parametres.entier('commission_pct', 0),
    ]);

    return Promise.all(
      comptes.map(async (compte) => {
        const [parStatut, commissions, relancesDues, dossiers] = await Promise.all([
          this.db.prospect.groupBy({
            by: ['statut_pipeline'],
            where: { commercial_id: compte.id },
            _count: true,
          }),
          this.db.commission.groupBy({
            by: ['statut'],
            where: { commercial_id: compte.id },
            _count: true,
            _sum: { montant_mad: true },
          }),
          this.db.relance.count({
            where: { commercial_id: compte.id, effectuee_le: null, prevue_le: { lte: new Date() } },
          }),
          this.db.prospect.findMany({
            where: { commercial_id: compte.id, etablissement_id: { not: null } },
            select: { etablissement_id: true },
          }),
        ]);

        const compteur = (statut: ProspectStatut) =>
          parStatut.find((l) => l.statut_pipeline === statut)?._count ?? 0;

        const commission = (statut: CommissionStatut) =>
          commissions.find((l) => l.statut === statut)?._sum.montant_mad ?? 0;

        const aValider = commission(CommissionStatut.a_valider);
        const validees = commission(CommissionStatut.validee);
        const reglees = commission(CommissionStatut.reglee);

        return {
          ...compte,
          // NUL QUAND RIEN N'A ÉTÉ NÉGOCIÉ, et l'écran le dit : le compte suit
          // alors le paramètre global. Recopier la valeur du jour ferait
          // croire à un taux propre, et changer le défaut n'aurait plus
          // d'effet sur personne.
          commission_pct: compte.commission_pct === null ? null : Number(compte.commission_pct),
          commission_pct_effectif:
            compte.commission_pct === null ? tauxGlobal : Number(compte.commission_pct),
          prospects: parStatut.reduce((somme, l) => somme + l._count, 0),
          transformes: compteur(ProspectStatut.transforme),
          perdus: compteur(ProspectStatut.perdu),
          relances_dues: relancesDues,
          commissions: commissions.reduce((somme, l) => somme + l._count, 0),
          commissions_mad: (Number(aValider) + Number(validees) + Number(reglees)).toFixed(2),
          /**
           * TROIS ÉTATS, PAS UN SEUL TOTAL (RG18 : « commission calculée à la
           * facturation, réglée seulement après validation Direction »). Les
           * additionner masquerait ce que la Direction doit encore regarder,
           * qui est précisément la décision que cet écran prépare.
           */
          commissions_a_valider_mad: Number(aValider).toFixed(2),
          commissions_validees_mad: Number(validees).toFixed(2),
          commissions_reglees_mad: Number(reglees).toFixed(2),
          ...(await this.chiffreAffaires(
            dossiers.map((d) => d.etablissement_id).filter((id): id is bigint => id !== null),
          )),
        };
      }),
    );
  }

  /**
   * Le chiffre d'affaires apporté par un commercial, ventilé par origine —
   * colonnes « CA — recherche (parents) », « CA — abonnements » et « CA total
   * généré » de la maquette `isAdminCommerciaux`.
   *
   * CES TROIS COLONNES RESTAIENT VIDES, et la première pour une raison de
   * fond : elle facture les vues de la page profil (RG12), que rien ne
   * comptait avant le 12 octobre 2026. Les afficher à zéro aurait été lisible
   * comme un commercial qui ne vend pas, au lieu d'une fonctionnalité absente.
   *
   * SUR LE HORS TAXE DES FACTURES ÉMISES, pas sur l'encaissé. C'est la
   * définition comptable du chiffre d'affaires, et surtout la seule qui rende
   * la colonne vérifiable : la commission naît à l'émission et se calcule sur
   * ce même hors taxe, de sorte que `commission ≈ taux × CA`. Compter
   * l'encaissé aurait affiché une commission due sur un CA qui ne l'explique
   * pas.
   *
   * `autres` EXISTE PARCE QUE LA MAQUETTE N'A QUE DEUX COLONNES mais que le
   * schéma connaît une troisième origine — le sponsoring. Sans elle, le total
   * dépasserait la somme des deux colonnes sans que rien ne l'explique, et
   * l'écart se lirait comme une erreur de calcul.
   */
  private async chiffreAffaires(etablissementIds: bigint[]) {
    if (etablissementIds.length === 0) {
      return {
        ca_recherche_ht: '0.00',
        ca_abonnements_ht: '0.00',
        ca_autres_ht: '0.00',
        ca_total_ht: '0.00',
      };
    }

    const [recherche, abonnements, total] = await Promise.all([
      this.db.facture.aggregate({
        where: { etablissement_id: { in: etablissementIds }, paiement_vue_id: { not: null } },
        _sum: { montant_ht: true },
      }),
      this.db.facture.aggregate({
        where: { etablissement_id: { in: etablissementIds }, abonnement_id: { not: null } },
        _sum: { montant_ht: true },
      }),
      this.db.facture.aggregate({
        where: { etablissement_id: { in: etablissementIds } },
        _sum: { montant_ht: true },
      }),
    ]);

    const somme = (valeur: Prisma.Decimal | null) => Number(valeur ?? 0);

    const ca = {
      recherche: somme(recherche._sum.montant_ht),
      abonnements: somme(abonnements._sum.montant_ht),
      total: somme(total._sum.montant_ht),
    };

    return {
      ca_recherche_ht: ca.recherche.toFixed(2),
      ca_abonnements_ht: ca.abonnements.toFixed(2),
      ca_autres_ht: Math.max(0, ca.total - ca.recherche - ca.abonnements).toFixed(2),
      ca_total_ht: ca.total.toFixed(2),
    };
  }

  /**
   * Les inscriptions commencées mais jamais terminées — à rattraper au
   * téléphone.
   *
   * CE SONT LES PROSPECTS LES PLUS CHAUDS DU LOT, et ils n'existaient pas il y
   * a peu : le formulaire public n'enregistrait rien tant qu'il n'était pas
   * complet, si bien qu'un directeur qui laissait son nom et son numéro puis
   * fermait l'onglet ne laissait aucune trace. Il avait pourtant fait la
   * moitié du chemin.
   *
   * NON PRISES : VISIBLES PAR TOUS. PRISES : PAR LEUR SEUL TITULAIRE. C'est
   * la règle posée par le client, et elle règle ce que l'affichage
   * entièrement partagé laissait ouvert — deux commerciaux appelaient la même
   * personne, qui entendait deux fois le même discours en dix minutes.
   *
   * ÉCART ASSUMÉ AVEC LA RG17, qui fait de l'attribution un acte
   * d'administration, et il ne vaut QUE pour ces lignes-là. Une inscription
   * abandonnée n'a pas de commercial ; attendre une décision d'attribution lui
   * ferait perdre ce qui fait son prix — un rappel pendant que la démarche est
   * encore fraîche. L'administration garde la main et peut réattribuer.
   *
   * `commercialId` NUL SIGNIFIE « ADMINISTRATION », comme partout dans ce
   * service : elle les voit toutes, prises ou non. Ne lui montrer que les
   * libres lui cacherait précisément ce qu'elle doit arbitrer.
   *
   * CELLES DE LA DERNIÈRE HEURE SONT ÉCARTÉES. Une inscription se termine le
   * plus souvent dans la minute ; appeler quelqu'un qui est encore en train de
   * remplir le second écran est le meilleur moyen de lui faire abandonner.
   */
  async inscriptionsIncompletes(commercialId: bigint | null) {
    const ilYAUneHeure = new Date(Date.now() - 3_600_000);

    return this.db.prospect.findMany({
      where: {
        complete_le: null,
        cree_le: { lt: ilYAUneHeure },
        ...(commercialId === null
          ? {}
          : { OR: [{ commercial_id: null }, { commercial_id: commercialId }] }),
      },
      // Les plus anciennes d'abord : ce sont celles qu'on risque de perdre.
      orderBy: { cree_le: 'asc' },
      take: 50,
      select: {
        id: true,
        contact_nom: true,
        telephone: true,
        statut_pipeline: true,
        cree_le: true,
        commercial: { select: { id: true, name: true } },
      },
    });
  }
}

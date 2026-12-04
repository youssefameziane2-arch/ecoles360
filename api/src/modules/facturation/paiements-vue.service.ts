import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../../common/audit/audit.service';
import { AppException, ERROR_CODES } from '../../common/errors';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ParametresFacturationService } from '../admin/parametres-facturation.service';
import { commissionSurFacture } from './commission';
import { montantsFacture } from './facturation.service';
import {
  AbonnementStatut,
  FactureStatut,
  NotificationType,
  PaiementVueStatut,
  PermissionPortee,
  RoleCode,
  type Prisma,
} from '../../generated/prisma';

/** TVA de repli si le paramètre a disparu — le Maroc applique 20 %. */
const TVA_DEFAUT_PCT = 20;

/**
 * Part du plafond à partir de laquelle l'école est prévenue, en pourcentage.
 *
 * QUATRE-VINGTS N'EST PAS UNE RÈGLE DE GESTION, c'est un repli. Le client a
 * demandé un rappel « quand l'épuisement des vues s'approche » sans en fixer
 * le seuil : il est donc réglable depuis l'écran « Paramètres », comme le
 * rappel d'échéance d'abonnement, et cette valeur ne sert que si le paramètre
 * a disparu.
 */
const RAPPEL_VUES_DEFAUT_PCT = 80;

/**
 * La période d'une date, au format de la colonne — `Char(7)`, « AAAA-MM ».
 *
 * EN UTC, comme les statistiques et les montants encaissés : un comptage dont
 * le mois dépendrait du fuseau du serveur basculerait d'un mois à l'autre au
 * redémarrage d'un conteneur, et la facture suivrait.
 */
export function periodeDe(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * Paiement à la vue — RG12.
 *
 * LE MODÈLE EXISTAIT DEPUIS LE PREMIER JOUR SANS UNE LIGNE POUR L'ALIMENTER.
 * `paiements_vue` portait son prix unitaire, son plafond et son compteur ;
 * aucun code ne les lisait, aucun ne les écrivait, et la troisième formule de
 * l'offre — celle que la page d'inscription présente aux écoles — n'existait
 * donc nulle part ailleurs que sur la maquette. La colonne « CA — recherche
 * (parents) » de l'écran « Commerciaux » restait vide pour cette seule raison.
 *
 * UNE VUE EST UN AFFICHAGE DE LA PAGE PROFIL, et c'est la maquette qui le dit
 * (`isAdminFactDetail` : « facturation selon les vues réelles de la page
 * profil, dans la limite du plafond »). Ce n'est donc PAS la « visite du
 * site » restée en arbitrage (B-40) : les deux notions se ressemblent et se
 * comptent ailleurs — l'une facture un client, l'autre alimente une
 * statistique.
 *
 * LE COMPTAGE EST SOUS VERROU DE LIGNE, et c'est une obligation du livrable :
 * deux parents qui ouvrent la même fiche à la même seconde liraient le même
 * compteur et écriraient la même valeur — une vue facturée pour deux rendues.
 * Pire, le plafond se franchirait : la RG12 dit « jamais dépassé ».
 *
 * UNE LIGNE PAR MOIS (`@@unique([etablissement_id, periode])`). Le contrat ne
 * se renouvelle pas par un acte d'administration : il court jusqu'à sa
 * suspension, et le passage d'un mois au suivant reporte le prix et le
 * plafond négociés. Attendre qu'un administrateur ouvre la période aurait
 * laissé passer les vues du 1er du mois sans les compter.
 */
@Injectable()
export class PaiementsVueService {
  private readonly logger = new Logger(PaiementsVueService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly parametres: ParametresFacturationService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Ouvre un contrat au paiement à la vue sur le mois en cours.
   *
   * LE PLANCHER EST VÉRIFIÉ ICI AUSSI, pour la même raison que sur
   * l'abonnement : c'est un commercial qui saisit ce prix, et un contrôle
   * laissé au navigateur se contourne avec la console. Au-dessus, rien ne le
   * bride.
   *
   * REFUSE SI UN CONTRAT COURT DÉJÀ. Deux contrats actifs sur le même
   * établissement rendraient le compteur ambigu : on ne saurait plus lequel
   * incrémenter, ni lequel facturer.
   */
  async ouvrir(
    etablissementId: bigint,
    dto: { prix_unitaire_mad: number; plafond_mensuel: number },
    adminId: bigint,
  ) {
    const plancher = await this.parametres.entier('plancher_vue_mad', 0);

    if (plancher > 0 && dto.prix_unitaire_mad < plancher) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        ERROR_CODES.VALIDATION_ECHOUEE,
        `Le prix par vue ne peut pas descendre sous le plancher de ${plancher} MAD HT.`,
      );
    }

    const etablissement = await this.db.etablissement.findUnique({
      where: { id: etablissementId },
      select: { id: true, nom: true },
    });

    if (!etablissement) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESSOURCE_INTROUVABLE,
        "Cet établissement n'existe pas.",
      );
    }

    const enCours = await this.db.paiementVue.findFirst({
      where: { etablissement_id: etablissementId, statut: PaiementVueStatut.actif },
      select: { id: true, periode: true },
    });

    if (enCours) {
      throw new AppException(
        HttpStatus.CONFLICT,
        ERROR_CODES.CONFLIT_METIER,
        'Un contrat au paiement à la vue court déjà pour cet établissement : suspendez-le avant d’en ouvrir un autre.',
      );
    }

    const periode = periodeDe(new Date());

    return this.db.$transaction(async (tx) => {
      const contrat = await tx.paiementVue.create({
        data: {
          etablissement_id: etablissementId,
          prix_unitaire_mad: dto.prix_unitaire_mad,
          plafond_mensuel: dto.plafond_mensuel,
          periode,
          statut: PaiementVueStatut.actif,
        },
      });

      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: 'paiement_vue.ouvert',
        cibleType: 'etablissement',
        cibleId: etablissementId,
        details: {
          etablissement: etablissement.nom,
          periode,
          prix_unitaire_mad: dto.prix_unitaire_mad,
          plafond_mensuel: dto.plafond_mensuel,
        },
      });

      return contrat;
    });
  }

  /**
   * Suspend le contrat en cours — le comptage s'arrête, les vues déjà
   * comptées restent dues.
   *
   * SUSPENDRE N'EFFACE RIEN. Le compteur du mois reste tel quel : il
   * représente des affichages qui ont eu lieu, et sa facture est encore à
   * émettre. Remettre le compteur à zéro ferait disparaître une créance.
   */
  async suspendre(etablissementId: bigint, adminId: bigint): Promise<void> {
    const contrat = await this.db.paiementVue.findFirst({
      where: { etablissement_id: etablissementId, statut: PaiementVueStatut.actif },
      select: { id: true, periode: true, compteur_mois_courant: true },
    });

    if (!contrat) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESSOURCE_INTROUVABLE,
        'Aucun contrat au paiement à la vue ne court pour cet établissement.',
      );
    }

    await this.db.$transaction(async (tx) => {
      await tx.paiementVue.update({
        where: { id: contrat.id },
        data: { statut: PaiementVueStatut.suspendu },
      });

      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: 'paiement_vue.suspendu',
        cibleType: 'etablissement',
        cibleId: etablissementId,
        details: { periode: contrat.periode, vues_comptees: contrat.compteur_mois_courant },
      });
    });
  }

  /**
   * Compte une vue de la page profil. Ne renvoie rien et ne lève rien :
   * l'appelant la déclenche et poursuit.
   *
   * L'ÉCHEC NE DOIT JAMAIS ROMPRE L'AFFICHAGE DE LA FICHE. Un parent qui
   * consulte une école n'a pas à voir une erreur parce qu'une ligne de
   * facturation n'a pas pu s'écrire ; la vue est alors perdue pour le
   * comptage, ce qui joue en faveur du client et jamais contre lui.
   */
  async compter(etablissementId: bigint): Promise<void> {
    try {
      const contrat = await this.contratDuMois(etablissementId);

      if (!contrat) return;

      await this.incrementer(etablissementId, contrat.id);
    } catch (erreur) {
      this.logger.warn(`Vue non comptée : ${(erreur as Error).message}`);
    }
  }

  /**
   * Émet la facture des vues d'une période — RG12, RG14, RG18.
   *
   * LE NOMBRE DE VUES VIENT DU COMPTEUR, PAS DE LA REQUÊTE, exactement comme
   * le montant d'une facture d'abonnement vient de l'abonnement. Laisser
   * l'écran envoyer un nombre permettrait de facturer des vues qui n'ont pas
   * eu lieu.
   *
   * LE PLAFOND EST APPLIQUÉ UNE SECONDE FOIS ICI. Le comptage le respecte
   * déjà ; le reprendre à la facturation protège le client du jour où un
   * plafond est abaissé après coup, ou d'un compteur abîmé par une reprise de
   * données — la RG12 dit « jamais dépassé », pas « rarement ».
   *
   * REFUSE UN COMPTEUR À ZÉRO. Une facture de zéro dirham est une pièce
   * comptable qui ne correspond à rien, et elle consommerait un numéro de la
   * séquence légale.
   */
  async facturer(paiementVueId: bigint, adminId: bigint, tauxCommissionPct?: number) {
    const contrat = await this.db.paiementVue.findUnique({
      where: { id: paiementVueId },
      include: { etablissement: { select: { id: true, nom: true } } },
    });

    if (!contrat) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESSOURCE_INTROUVABLE,
        "Ce contrat au paiement à la vue n'existe pas.",
      );
    }

    const dejaFacturee = await this.db.facture.findFirst({
      where: { paiement_vue_id: contrat.id },
      select: { numero: true },
    });

    if (dejaFacturee) {
      throw new AppException(
        HttpStatus.CONFLICT,
        ERROR_CODES.CONFLIT_METIER,
        `Les vues de ${contrat.periode} ont déjà été facturées (${dejaFacturee.numero}).`,
      );
    }

    const vues = Math.min(contrat.compteur_mois_courant, contrat.plafond_mensuel);

    if (vues === 0) {
      throw new AppException(
        HttpStatus.CONFLICT,
        ERROR_CODES.CONFLIT_METIER,
        `Aucune vue comptée en ${contrat.periode} : il n’y a rien à facturer.`,
      );
    }

    const tvaPct = await this.parametres.entier('tva_pct', TVA_DEFAUT_PCT);

    // AUCUNE REMISE SUR LES VUES. La RG11 ne l'accorde qu'à l'annuel réglé en
    // une fois ; l'appliquer ici serait un rabais que personne n'a négocié.
    const { montantHt, tva, totalTtc } = montantsFacture({
      tarif: Number(contrat.prix_unitaire_mad) * vues,
      remisePct: 0,
      tvaPct,
    });

    return this.db.$transaction(async (tx) => {
      const numero = await this.numeroSuivant(tx);

      const facture = await tx.facture.create({
        data: {
          etablissement_id: contrat.etablissement_id,
          numero,
          objet: `Paiement à la vue ${contrat.periode} — ${vues} vue(s) — ${contrat.etablissement.nom}`,
          paiement_vue_id: contrat.id,
          montant_ht: montantHt,
          tva,
          total_ttc: totalTtc,
          statut_paiement: FactureStatut.non_payee,
        },
      });

      await commissionSurFacture(tx, {
        etablissementId: contrat.etablissement_id,
        factureId: facture.id,
        montantHt,
        tauxAppele: tauxCommissionPct,
        tauxGlobal: () => this.parametres.entier('commission_pct', 0),
      });

      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: 'facture.emise',
        cibleType: 'facture',
        cibleId: facture.id,
        details: {
          numero,
          etablissement: contrat.etablissement.nom,
          periode: contrat.periode,
          vues,
          montant_ht: montantHt,
          total_ttc: totalTtc,
        },
      });

      return facture;
    });
  }

  // ---------------------------------------------------------------------------
  //  Interne
  // ---------------------------------------------------------------------------

  /**
   * La ligne du mois en cours, créée si le contrat court et que le mois vient
   * de changer ; nulle si l'établissement n'est pas au paiement à la vue.
   *
   * LE REPORT EST IDEMPOTENT PAR LA CONTRAINTE D'UNICITÉ, pas par une lecture
   * préalable. Deux vues simultanées le 1er du mois à 00 h 00 tenteraient
   * toutes deux la création ; la seconde reçoit `P2002` et relit la ligne que
   * la première vient d'écrire. Vérifier avant d'écrire aurait laissé les deux
   * passer le test puis échouer à l'insertion.
   */
  private async contratDuMois(
    etablissementId: bigint,
  ): Promise<{ id: bigint; periode: string } | null> {
    const periode = periodeDe(new Date());

    const courant = await this.db.paiementVue.findUnique({
      where: { etablissement_id_periode: { etablissement_id: etablissementId, periode } },
      select: { id: true, periode: true, statut: true },
    });

    if (courant) {
      return courant.statut === PaiementVueStatut.actif ? courant : null;
    }

    // Le mois précédent fait foi : c'est lui qui porte le prix et le plafond
    // négociés, et son statut dit si le contrat court toujours.
    const precedent = await this.db.paiementVue.findFirst({
      where: { etablissement_id: etablissementId, statut: PaiementVueStatut.actif },
      orderBy: { periode: 'desc' },
      select: { prix_unitaire_mad: true, plafond_mensuel: true },
    });

    if (!precedent) return null;

    try {
      return await this.db.paiementVue.create({
        data: {
          etablissement_id: etablissementId,
          prix_unitaire_mad: precedent.prix_unitaire_mad,
          plafond_mensuel: precedent.plafond_mensuel,
          periode,
          statut: PaiementVueStatut.actif,
        },
        select: { id: true, periode: true },
      });
    } catch {
      return this.db.paiementVue.findUnique({
        where: { etablissement_id_periode: { etablissement_id: etablissementId, periode } },
        select: { id: true, periode: true },
      });
    }
  }

  /**
   * La visibilité achetée est-elle épuisée ?
   *
   * DÉCISION DU CLIENT, 4 décembre 2026, qui clôt B-62 : « la limite doit
   * correspondre aux deux types d'abonnement, par vue et par durée », et
   * « on ne donne pas gratuitement ». La limite vaut donc pour les deux
   * formules — le plafond de vues pour l'une, la date d'échéance pour l'autre.
   *
   * TROIS CAS, ET SEUL LE DERNIER MASQUE LA FICHE.
   *
   *   1. Une visibilité court encore — abonnement non échu, ou contrat au
   *      paiement à la vue avec du quota. Rien n'est épuisé.
   *   2. Rien n'a jamais été acheté. Ce n'est pas une limite atteinte, c'est
   *      une situation que la RG14 gouverne au moment de PUBLIER, pas après.
   *      Masquer ces fiches inventerait une règle que personne n'a demandée.
   *   3. Quelque chose a été acheté, et il est consommé ou échu. La fiche
   *      bascule sur l'écran de mise à jour.
   *
   * L'ÉCHÉANCE EST COMPARÉE À LA DATE, PAS AU STATUT. Aucun traitement ne
   * passe un abonnement à `expire` : une ligne dont l'échéance est dépassée
   * reste `actif` en base indéfiniment. S'en remettre au statut laisserait
   * servir gratuitement une visibilité qui n'est plus payée, ce que le client
   * refuse explicitement.
   */
  async visibiliteEpuisee(etablissementId: bigint): Promise<boolean> {
    const aujourdhui = new Date();
    aujourdhui.setHours(0, 0, 0, 0);

    const [abonnementCourant, abonnementsSouscrits, contrat] = await Promise.all([
      this.db.abonnement.findFirst({
        where: {
          etablissement_id: etablissementId,
          statut: { in: [AbonnementStatut.actif, AbonnementStatut.essai] },
          echeance: { gte: aujourdhui },
        },
        select: { id: true },
      }),
      this.db.abonnement.count({ where: { etablissement_id: etablissementId } }),
      this.db.paiementVue.findUnique({
        where: {
          etablissement_id_periode: {
            etablissement_id: etablissementId,
            periode: periodeDe(new Date()),
          },
        },
        select: { statut: true, compteur_mois_courant: true, plafond_mensuel: true },
      }),
    ]);

    if (abonnementCourant) return false;

    const vuesRestantes =
      contrat !== null &&
      contrat.statut === PaiementVueStatut.actif &&
      contrat.compteur_mois_courant < contrat.plafond_mensuel;

    if (vuesRestantes) return false;

    return abonnementsSouscrits > 0 || contrat !== null;
  }

  /**
   * Incrémente le compteur sous verrou, sans jamais franchir le plafond.
   *
   * LE VERROU PORTE SUR LA LIGNE DU MOIS, qui existe forcément à ce point —
   * `contratDuMois` vient de la rendre. Un `SELECT … FOR UPDATE` sans
   * résultat ne verrouille rien, et c'est le piège qu'on évite en créant la
   * ligne avant d'ouvrir la transaction.
   *
   * LA NOTIFICATION PART À L'ÉGALITÉ EXACTE, donc une seule fois : l'appel
   * suivant lit un compteur déjà au plafond et sort avant d'écrire.
   */
  private async incrementer(etablissementId: bigint, paiementVueId: bigint): Promise<void> {
    const pourcentage = await this.parametres.entier('rappel_vues_pct', RAPPEL_VUES_DEFAUT_PCT);

    const verdict = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM paiements_vue WHERE id = ${paiementVueId} FOR UPDATE`;

      const ligne = await tx.paiementVue.findUnique({
        where: { id: paiementVueId },
        select: { compteur_mois_courant: true, plafond_mensuel: true },
      });

      if (!ligne || ligne.compteur_mois_courant >= ligne.plafond_mensuel) {
        return { atteint: false, proche: false, restantes: 0 };
      }

      const compteur = ligne.compteur_mois_courant + 1;

      await tx.paiementVue.update({
        where: { id: paiementVueId },
        data: { compteur_mois_courant: compteur },
      });

      /**
       * LE SEUIL EST FRANCHI UNE SEULE FOIS, à l'égalité exacte, comme le
       * plafond : les vues suivantes passent au-dessus et ne redéclenchent
       * rien. Un rappel répété à chaque consultation cesserait d'être lu.
       *
       * `seuil < plafond` écarte le cas où le pourcentage vaut cent : le
       * rappel se confondrait alors avec l'alerte de plafond atteint, et
       * l'école recevrait deux messages pour le même événement.
       */
      const seuil = Math.ceil((ligne.plafond_mensuel * pourcentage) / 100);

      return {
        atteint: compteur === ligne.plafond_mensuel,
        proche: seuil < ligne.plafond_mensuel && compteur === seuil,
        restantes: ligne.plafond_mensuel - compteur,
      };
    });

    if (verdict.proche) {
      /**
       * PRÉVENIR PENDANT QU'ELLE PEUT ENCORE AGIR. L'alerte de plafond
       * atteint arrive quand la fiche est déjà masquée : elle constate, elle
       * ne prévient pas. Le client a demandé un rappel à l'approche, pour que
       * l'école ait le temps de relever son plafond ou de renouveler.
       */
      await this.notifications.sansRompre(async () => {
        await this.notifications.pourEtablissement(
          this.db,
          etablissementId,
          PermissionPortee.fiches,
          NotificationType.plafond_vue_proche,
          `Il vous reste ${verdict.restantes} vue${verdict.restantes > 1 ? 's' : ''} ce mois-ci. ` +
            'Une fois le plafond atteint, votre fiche affichera un écran de mise à jour jusqu’au mois prochain.',
        );

        /**
         * L'ADMINISTRATION AUSSI, et ce n'est pas une politesse : tant qu'une
         * fiche n'est pas revendiquée, `proprietaire_user_id` reste nul
         * (RG04) et l'avertissement destiné à l'école ne trouve personne.
         * C'est de toute façon l'administration qui relève un plafond.
         */
        const etablissement = await this.db.etablissement.findUnique({
          where: { id: etablissementId },
          select: { nom: true },
        });

        await this.notifications.pourAdministration(
          this.db,
          NotificationType.plafond_vue_proche,
          `${etablissement?.nom ?? 'Un établissement'} approche de son plafond de vues : ` +
            `${verdict.restantes} restante${verdict.restantes > 1 ? 's' : ''} ce mois-ci.`,
        );
      });
    }

    if (!verdict.atteint) return;

    /**
     * PRÉVENIR L'ÉCOLE ET L'ADMINISTRATION, pas l'une ou l'autre. L'école
     * cesse d'être servie au-delà du plafond et doit pouvoir le relever ;
     * l'administration est celle qui le relèvera.
     *
     * HORS DE LA TRANSACTION DU COMPTAGE, et sans rompre : une vue comptée
     * dont la notification échoue reste une vue comptée.
     */
    await this.notifications.sansRompre(async () => {
      const etablissement = await this.db.etablissement.findUnique({
        where: { id: etablissementId },
        select: { nom: true },
      });

      const nom = etablissement?.nom ?? 'Un établissement';

      await this.notifications.pourEtablissement(
        this.db,
        etablissementId,
        PermissionPortee.fiches,
        NotificationType.plafond_vue_atteint,
        'Votre plafond de vues mensuel est atteint : votre fiche reste en ligne, mais les vues suivantes ne sont plus comptées ce mois-ci.',
      );

      await this.notifications.pourAdministration(
        this.db,
        NotificationType.plafond_vue_atteint,
        `${nom} a atteint son plafond de vues du mois.`,
      );
    });
  }

  /**
   * Numéro suivant de la séquence annuelle — `F2026-000641`.
   *
   * DUPLIQUÉ DEPUIS `FacturationService`, ET C'EST LE MOINS MAUVAIS CHOIX.
   * Le verrou doit s'ouvrir dans la transaction qui écrit la facture ;
   * partager la méthode supposait l'injection croisée de deux services qui
   * écrivent, ou un troisième service pour une requête de cinq lignes. Le
   * verrou, lui, est le même : il porte sur les factures de l'année, quelle
   * que soit l'origine de celle qu'on numérote.
   */
  private async numeroSuivant(tx: Prisma.TransactionClient): Promise<string> {
    const annee = new Date().getFullYear();
    const prefixe = `F${annee}-`;

    const lignes = await tx.$queryRaw<{ numero: string }[]>`
      SELECT numero FROM factures
      WHERE numero LIKE ${`${prefixe}%`}
      ORDER BY numero DESC
      LIMIT 1
      FOR UPDATE
    `;

    const dernier = lignes[0]?.numero;
    const rang = dernier ? Number.parseInt(dernier.slice(prefixe.length), 10) + 1 : 1;

    return `${prefixe}${String(rang).padStart(6, '0')}`;
  }
}

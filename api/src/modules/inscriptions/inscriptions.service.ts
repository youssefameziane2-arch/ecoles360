import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../../common/audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType, ProspectSource, ProspectStatut } from '../../generated/prisma';
import { DebutInscriptionDto } from './dto/debut-inscription.dto';
import { InscriptionDto } from './dto/inscription.dto';

/**
 * Demandes de référencement venues du site public — RG17.
 *
 * LE PROSPECT NAÎT SANS COMMERCIAL, en `nouveau`. C'est exactement l'état que
 * le pipeline attend : la colonne « Nouveaux » de l'écran CRM est faite pour
 * ça, et l'attribution est un acte d'administration (RG17), pas un effet de
 * bord d'un formulaire public. Le choisir ici — au hasard, ou au premier de la
 * liste — donnerait un dossier à quelqu'un sans que personne ne l'ait décidé,
 * et la commission qui en découlerait (RG18) serait le fruit de ce hasard.
 *
 * AUCUNE FICHE N'EST CRÉÉE. Une demande d'inscription n'est pas un
 * établissement : la fiche naît quand l'administration la crée, après contact
 * (RG20). En créer une ici ferait apparaître sur le site public, en
 * `en_attente`, le nom de toute école qu'un plaisantin aurait saisie.
 */
@Injectable()
export class InscriptionsService {
  private readonly logger = new Logger('Inscriptions');

  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Première étape — un nom, un téléphone, et la promesse d'un rappel.
   *
   * LE PROSPECT NAÎT INCOMPLET, ET C'EST TOUT L'INTÉRÊT. Avant, un directeur
   * qui laissait ses coordonnées puis fermait l'onglet ne laissait rien : la
   * demande n'était enregistrée qu'une fois les onze champs remplis. Il avait
   * pourtant fait la moitié du chemin, et c'est précisément celui qu'un appel
   * rattrape. `complete_le` reste nul tant que la seconde étape n'est pas
   * venue ; l'écran du commercial cherche exactement cela.
   *
   * LE JETON N'EST PAS L'IDENTIFIANT DU PROSPECT. Cette route publique ne rend
   * jamais d'identifiant — le publier donnerait le compte des demandes reçues
   * à quiconque en dépose deux. Un aléa de 32 octets ne permet que de
   * compléter sa propre demande, et c'est tout ce qu'on lui demande.
   */
  async commencer(dto: DebutInscriptionDto) {
    const jeton = randomBytes(32).toString('hex');

    const prospect = await this.db.prospect.create({
      data: {
        contact_nom: dto.contact_nom,
        telephone: dto.telephone,
        consentement: dto.consentement,
        source: ProspectSource.formulaire,
        statut_pipeline: ProspectStatut.nouveau,
        jeton_reprise: jeton,
      },
      select: { id: true, cree_le: true },
    });

    await this.audit.journaliser(this.db, {
      userId: null,
      roleActeur: 'systeme',
      action: 'inscription.commencee',
      cibleType: 'prospect',
      cibleId: prospect.id,
      details: { consentement: dto.consentement },
    });

    this.logger.log(`Inscription commencée — ${dto.contact_nom}`);

    /**
     * L'ADMINISTRATION N'EST PAS PRÉVENUE ICI, contrairement à une demande
     * complète. Une inscription commencée se termine le plus souvent dans la
     * minute : alerter à la première étape enverrait deux notifications pour
     * un seul dossier, et la seconde annulerait la première. Les demandes qui
     * restent en plan sont ramassées par l'écran du commercial, pas par une
     * alerte à l'unité.
     */
    return { recue_le: prospect.cree_le, jeton_reprise: jeton };
  }

  async deposer(dto: InscriptionDto) {
    /**
     * REPRENDRE PLUTÔT QUE DUPLIQUER. Sans cela, un directeur qui va au bout
     * du formulaire laisserait DEUX lignes dans le CRM : celle de son nom et
     * de son numéro, puis celle de sa demande complète. Le commercial
     * rappellerait quelqu'un qui a déjà tout dit.
     */
    const reprise = dto.jeton_reprise
      ? await this.db.prospect.findUnique({
          where: { jeton_reprise: dto.jeton_reprise },
          select: { id: true, complete_le: true },
        })
      : null;

    if (reprise) {
      return this.completer(reprise.id, dto);
    }

    const prospect = await this.db.prospect.create({
      data: {
        etablissement_nom: dto.etablissement_nom,
        ville: dto.ville ?? null,
        quartier: dto.quartier ?? null,
        type_vise: dto.type_vise ?? null,
        contact_nom: dto.contact_nom,
        contact_fonction: dto.contact_fonction ?? null,
        telephone: dto.telephone,
        email: dto.email ?? null,
        formule_visee: dto.formule_visee ?? null,
        message: dto.message ?? null,
        consentement: dto.consentement,
        source: ProspectSource.formulaire,
        statut_pipeline: ProspectStatut.nouveau,
        // Remplie d'une traite : complète dès sa naissance.
        complete_le: new Date(),
      },
      select: { id: true, etablissement_nom: true, cree_le: true },
    });

    /**
     * JOURNALISÉ SOUS L'ACTEUR « systeme » : aucun humain de la maison n'a
     * cliqué, l'acte vient d'internet.
     *
     * SANS L'ADRESSE IP, bien que la colonne existe. Une IP est une donnée
     * personnelle, et la garder trois ans pour une demande légitime
     * contredirait la minimisation appliquée partout ailleurs. La limitation
     * de débit suffit à freiner les envois automatisés ; ce qu'elle laisse
     * passer se voit dans la colonne « Nouveaux » du CRM, pas dans un journal.
     */
    await this.audit.journaliser(this.db, {
      userId: null,
      roleActeur: 'systeme',
      action: 'inscription.deposee',
      cibleType: 'prospect',
      cibleId: prospect.id,
      details: {
        etablissement_nom: prospect.etablissement_nom,
        formule_visee: dto.formule_visee ?? null,
        consentement: dto.consentement,
      },
    });

    this.logger.log(`Demande de référencement — ${prospect.etablissement_nom}`);

    /**
     * L'ADMINISTRATION EST PRÉVENUE, ET ELLE SEULE (B-46).
     *
     * C'était le seul événement commercial du produit que rien ne signalait :
     * une école demandait à être référencée, et l'information attendait qu'un
     * humain pense à ouvrir le CRM. Pour un annuaire dont le modèle est que
     * les établissements paient leur visibilité, c'est l'alerte qui rapporte
     * le plus.
     *
     * PAS LES COMMERCIAUX, bien que ce soit leur métier. Un prospect naît sans
     * commercial, et l'attribution est un acte d'administration (RG17) : leur
     * écran ne montre que leur portefeuille, donc prévenir tout le monde d'un
     * dossier que personne ne peut encore prendre créerait une course là où le
     * livrable veut une décision.
     *
     * `sansRompre` PARCE QUE LA DEMANDE EST LE BIEN. Elle est déjà enregistrée
     * et visible dans la colonne « Nouveaux » : la perdre parce qu'on n'a pas
     * su prévenir serait absurde.
     *
     * NI LE NOM DU CONTACT, NI SON TÉLÉPHONE dans le texte, bien qu'on les
     * ait sous la main. Ce contenu part aussi par e-mail et dort ensuite dans
     * la boîte de chaque administrateur, hors de toute purge. Le rôle d'une
     * alerte est de dire OÙ REGARDER ; les coordonnées vivent dans le CRM,
     * qui les protège et les anonymise à douze mois. C'est la même
     * minimisation que partout ailleurs (loi 09-08).
     */
    await this.notifications.sansRompre(() =>
      this.notifications.pourAdministration(
        this.db,
        NotificationType.inscription,
        `${prospect.etablissement_nom}${dto.ville ? ` (${dto.ville})` : ''} demande à être référencé.`,
      ),
    );

    /**
     * LA RÉPONSE NE REND PAS L'IDENTIFIANT. Il n'ouvre aucun écran côté
     * visiteur, et le publier donnerait le compte des demandes reçues à
     * quiconque en déposerait deux — une information commerciale que rien
     * n'oblige à donner.
     */
    return {
      recue_le: prospect.cree_le,
      message: 'Votre demande est enregistrée. Un conseiller vous rappelle sous 48 heures ouvrées.',
    };
  }

  /**
   * Complète une demande commencée à l'étape précédente.
   *
   * LE JETON EST CONSOMMÉ, PAS SEULEMENT VÉRIFIÉ. Le laisser en place
   * permettrait de réécrire la demande autant de fois qu'on veut, des heures
   * après, depuis n'importe où — et le commercial travaillerait sur une fiche
   * qui change sous ses yeux.
   *
   * LE CONSENTEMENT N'EST PAS RÉÉCRIT À LA BAISSE. Il a été donné à la
   * première étape, sans quoi rien n'aurait été enregistré ; la seconde ne
   * peut que le confirmer. Le DTO l'exige de toute façon à `true`.
   */
  private async completer(id: bigint, dto: InscriptionDto) {
    const prospect = await this.db.prospect.update({
      where: { id },
      data: {
        etablissement_nom: dto.etablissement_nom,
        ville: dto.ville ?? null,
        quartier: dto.quartier ?? null,
        type_vise: dto.type_vise ?? null,
        contact_nom: dto.contact_nom,
        contact_fonction: dto.contact_fonction ?? null,
        telephone: dto.telephone,
        email: dto.email ?? null,
        formule_visee: dto.formule_visee ?? null,
        message: dto.message ?? null,
        consentement: dto.consentement,
        complete_le: new Date(),
        jeton_reprise: null,
      },
      select: { id: true, etablissement_nom: true, cree_le: true },
    });

    await this.audit.journaliser(this.db, {
      userId: null,
      roleActeur: 'systeme',
      action: 'inscription.completee',
      cibleType: 'prospect',
      cibleId: prospect.id,
      details: {
        etablissement_nom: prospect.etablissement_nom,
        formule_visee: dto.formule_visee ?? null,
      },
    });

    this.logger.log(`Inscription complétée — ${prospect.etablissement_nom}`);

    // L'alerte part MAINTENANT, et pas à la première étape : c'est ici que le
    // dossier devient exploitable par l'administration (B-46).
    await this.notifications.sansRompre(() =>
      this.notifications.pourAdministration(
        this.db,
        NotificationType.inscription,
        `${prospect.etablissement_nom}${dto.ville ? ` (${dto.ville})` : ''} demande à être référencé.`,
      ),
    );

    return {
      recue_le: prospect.cree_le,
      message: 'Votre demande est enregistrée. Un conseiller vous rappelle sous 48 heures ouvrées.',
    };
  }
}

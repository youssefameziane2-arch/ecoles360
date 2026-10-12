import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Algorithm, hash } from '@node-rs/argon2';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../../common/audit/audit.service';
import { AppException, ERROR_CODES } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { RoleCode, UserStatut } from '../../generated/prisma';
import { CreerCompteDto } from './dto/creer-compte.dto';
import { ModifierCompteDto } from './dto/modifier-compte.dto';

/**
 * Création et réinitialisation des comptes de personnel — écrans
 * `isAdminUsers` et `isAdminCommerciaux`.
 *
 * QUI A LE DROIT DE CRÉER : l'administration, et elle seule. Ce n'est pas une
 * règle inventée — les notes du client du 28 septembre 2026 l'écrivent :
 * « l'admin, lorsqu'il ajoute le secrétaire, il lui donne du privilège ».
 *
 * COMMENT LE MOT DE PASSE ATTEINT SON TITULAIRE — la question qui bloquait cet
 * écran. Il est TIRÉ AU SORT et rendu UNE SEULE FOIS, à l'administrateur qui
 * vient de créer le compte, à charge pour lui de le transmettre. Ce n'est pas
 * la meilleure réponse possible : un lien de première connexion envoyé par
 * courriel vaudrait mieux, et c'est ce qu'il faudra faire. Mais il n'y a aucun
 * envoi d'e-mail dans ce projet, et c'est exactement la convention déjà posée
 * par `compte:creer` en ligne de commande — un seul usage, jamais stocké en
 * clair, la base n'en gardant qu'un hachage Argon2id.
 *
 * LE MOT DE PASSE N'EST PAS JOURNALISÉ, et ne doit jamais l'être. Le journal
 * garde qui a créé quel compte, pour quel rôle ; il ne garde pas le secret.
 */
@Injectable()
export class ComptesService {
  private readonly logger = new Logger('Comptes');

  constructor(
    private readonly db: PrismaService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
  ) {}

  async creer(dto: CreerCompteDto, adminId: bigint) {
    const email = dto.email.trim().toLowerCase();

    const existant = await this.db.user.findUnique({ where: { email }, select: { id: true } });

    if (existant) {
      throw new AppException(
        HttpStatus.CONFLICT,
        ERROR_CODES.CONFLIT_METIER,
        'Un compte existe déjà avec cette adresse.',
      );
    }

    const role = await this.db.role.findUniqueOrThrow({ where: { code: dto.role } });

    /**
     * LE RATTACHEMENT N'EST ACCEPTÉ QUE POUR UN SECRÉTARIAT. Posé sur un
     * commercial, il n'aurait aucun effet — aucune de ses routes ne le lit —
     * mais laisserait croire, en relisant la base, qu'un commercial « est » à
     * une école. Le silence serait pire que le refus.
     */
    if (dto.etablissement_id && dto.role !== RoleCode.secretariat) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        ERROR_CODES.VALIDATION_ECHOUEE,
        'Seul un compte de secrétariat se rattache à un établissement.',
      );
    }

    let rattachement: bigint | null = null;

    if (dto.etablissement_id) {
      const etablissement = await this.db.etablissement.findUnique({
        where: { id: BigInt(dto.etablissement_id) },
        select: { id: true },
      });

      if (!etablissement) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          ERROR_CODES.VALIDATION_ECHOUEE,
          "Cet établissement n'existe pas.",
        );
      }

      rattachement = etablissement.id;
    }

    const motDePasse = this.motDePasseTireAuSort();

    const compte = await this.db.$transaction(async (tx) => {
      const cree = await tx.user.create({
        data: {
          email,
          name: dto.nom.trim(),
          role_id: role.id,
          passwordHash: await hash(motDePasse, { algorithm: Algorithm.Argon2id }),
          statut: UserStatut.actif,
          telephone: dto.telephone?.trim() || null,
          etablissement_rattache_id: rattachement,
        },
        select: { id: true, email: true, name: true },
      });

      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: 'compte.cree',
        cibleType: 'user',
        cibleId: cree.id,
        // Le rôle et le rattachement, jamais le mot de passe.
        details: {
          email: cree.email,
          role: dto.role,
          etablissement_rattache: rattachement?.toString() ?? null,
        },
      });

      return cree;
    });

    this.logger.log(`Compte créé : ${compte.email} (${dto.role})`);

    /**
     * UN SECRÉTARIAT NAÎT SANS AUCUNE PORTÉE (RG05). Lui en accorder
     * d'office — même les trois — déciderait à la place de l'administrateur ce
     * qu'il délègue, alors que c'est précisément le geste que l'écran lui
     * demande ensuite, ligne par ligne.
     */
    return { ...compte, mot_de_passe: motDePasse };
  }

  /**
   * Modifie un compte de personnel — bouton « Modifier » des deux écrans.
   *
   * IL N'Y AVAIT AUCUN MOYEN DE CORRIGER QUOI QUE CE SOIT. On créait un
   * compte, on pouvait le suspendre et lui refaire un mot de passe ; une
   * faute de frappe dans un nom, un numéro de ligne changé ou un taux
   * renégocié imposaient de créer un second compte et d'abandonner le
   * premier — en laissant ses commissions sur une personne qui n'existe plus.
   *
   * CHAQUE CHAMP RÉSERVÉ À UN RÔLE EST REFUSÉ AILLEURS, pas ignoré. Le taux
   * de commission posé sur un secrétariat n'aurait aucun effet — rien ne le
   * lit — mais laisserait croire, en relisant la base, qu'un secrétariat
   * touche des commissions. C'est le choix déjà fait pour le rattachement à
   * la création : le silence serait pire que le refus.
   */
  async modifier(userId: bigint, dto: ModifierCompteDto, adminId: bigint) {
    const compte = await this.db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        telephone: true,
        commission_pct: true,
        etablissement_rattache_id: true,
        role: { select: { code: true } },
      },
    });

    if (!compte) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESSOURCE_INTROUVABLE,
        "Ce compte n'existe pas.",
      );
    }

    /**
     * PAS SUR UN SUPERADMIN, pour la même raison que la réinitialisation :
     * changer l'adresse d'un autre administrateur revient à prendre son
     * compte, puisque c'est par elle qu'on se connecte et qu'on se fait
     * renvoyer un mot de passe.
     */
    if (compte.role.code === RoleCode.superadmin) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.ACCES_REFUSE,
        'Un compte d’administrateur ne se modifie pas depuis cet écran.',
      );
    }

    if (dto.commission_pct !== undefined && compte.role.code !== RoleCode.commercial) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        ERROR_CODES.VALIDATION_ECHOUEE,
        'Seul un commercial a un taux de commission.',
      );
    }

    if (dto.etablissement_id !== undefined && compte.role.code !== RoleCode.secretariat) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        ERROR_CODES.VALIDATION_ECHOUEE,
        'Seul un compte de secrétariat se rattache à un établissement.',
      );
    }

    const email = dto.email?.trim().toLowerCase();

    if (email && email !== compte.email) {
      const existant = await this.db.user.findUnique({
        where: { email },
        select: { id: true },
      });

      if (existant) {
        throw new AppException(
          HttpStatus.CONFLICT,
          ERROR_CODES.CONFLIT_METIER,
          'Un compte existe déjà avec cette adresse.',
        );
      }
    }

    let rattachement: bigint | null | undefined;

    if (dto.etablissement_id !== undefined) {
      if (dto.etablissement_id === null) {
        rattachement = null;
      } else {
        const etablissement = await this.db.etablissement.findUnique({
          where: { id: BigInt(dto.etablissement_id) },
          select: { id: true },
        });

        if (!etablissement) {
          throw new AppException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            ERROR_CODES.VALIDATION_ECHOUEE,
            "Cet établissement n'existe pas.",
          );
        }

        rattachement = etablissement.id;
      }
    }

    const modifications = {
      ...(email !== undefined ? { email } : {}),
      ...(dto.nom !== undefined ? { name: dto.nom.trim() } : {}),
      ...(dto.telephone !== undefined ? { telephone: dto.telephone?.trim() || null } : {}),
      ...(dto.commission_pct !== undefined ? { commission_pct: dto.commission_pct } : {}),
      ...(rattachement !== undefined ? { etablissement_rattache_id: rattachement } : {}),
    };

    if (Object.keys(modifications).length === 0) {
      return { id: compte.id, email: compte.email, nom: compte.name };
    }

    const modifie = await this.db.$transaction(async (tx) => {
      const resultat = await tx.user.update({
        where: { id: compte.id },
        data: modifications,
        select: { id: true, email: true, name: true },
      });

      /**
       * L'AVANT ET L'APRÈS, CHAMP PAR CHAMP (RG15, RG26). Un taux de
       * commission qui change déplace de l'argent ; le journal doit pouvoir
       * dire lequel s'appliquait le jour d'une facture, et la seule valeur
       * nouvelle ne répondrait pas à cette question.
       */
      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: 'compte.modifie',
        cibleType: 'user',
        cibleId: compte.id,
        details: {
          email: compte.email,
          champs_modifies: {
            ...(email !== undefined ? { email: { avant: compte.email, apres: email } } : {}),
            ...(dto.nom !== undefined
              ? { nom: { avant: compte.name, apres: dto.nom.trim() } }
              : {}),
            ...(dto.telephone !== undefined
              ? { telephone: { avant: compte.telephone, apres: dto.telephone?.trim() || null } }
              : {}),
            ...(dto.commission_pct !== undefined
              ? {
                  commission_pct: {
                    avant: compte.commission_pct === null ? null : Number(compte.commission_pct),
                    apres: dto.commission_pct,
                  },
                }
              : {}),
            ...(rattachement !== undefined
              ? {
                  etablissement_rattache: {
                    avant: compte.etablissement_rattache_id?.toString() ?? null,
                    apres: rattachement?.toString() ?? null,
                  },
                }
              : {}),
          },
        },
      });

      return resultat;
    });

    /**
     * UNE ADRESSE QUI CHANGE COUPE LES SESSIONS. C'est l'identifiant de
     * connexion : le laisser changer sous une session ouverte laisserait
     * quelqu'un connecté avec une adresse qui n'existe plus, et le vrai
     * titulaire se connecterait en parallèle. Même exigence que RG25.
     */
    if (email !== undefined && email !== compte.email) {
      await this.auth.revoquerSessions(compte.id);
    }

    return { id: modifie.id, email: modifie.email, nom: modifie.name };
  }

  /**
   * Suspend ou réactive un compte de personnel — RG25.
   *
   * LA SUSPENSION COUPE L'ACCÈS TOUT DE SUITE, elle n'attend pas l'expiration
   * de la session en cours. C'est la raison d'être des sessions en Redis :
   * `revoquerSessions` balaie le préfixe du compte et détruit ce qui traîne.
   * Sans cet appel, un compte suspendu garderait douze heures d'accès.
   *
   * UNE SEULE IMPLÉMENTATION POUR LES DEUX ÉCRANS. `SecretariatService` la
   * portait, restreinte au secrétariat ; l'écran « Commerciaux » a le même
   * bouton, et en écrire une seconde version aurait laissé l'une des deux
   * oublier la révocation des sessions — le seul geste qui rende la
   * suspension immédiate.
   */
  async basculerStatut(userId: bigint, suspendu: boolean, adminId: bigint): Promise<void> {
    const compte = await this.db.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: { select: { code: true } } },
    });

    if (!compte) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESSOURCE_INTROUVABLE,
        "Ce compte n'existe pas.",
      );
    }

    /**
     * PAS SUR UN SUPERADMIN. Suspendre la direction depuis un écran
     * d'administration permettrait à un administrateur d'en évincer un autre,
     * et au dernier d'entre eux de se verrouiller lui-même dehors.
     */
    if (compte.role.code === RoleCode.superadmin) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.ACCES_REFUSE,
        'Un compte d’administrateur ne se suspend pas depuis un écran.',
      );
    }

    await this.db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { statut: suspendu ? UserStatut.suspendu : UserStatut.actif },
      });

      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: suspendu ? 'compte.suspendu' : 'compte.reactive',
        cibleType: 'user',
        cibleId: userId,
        details: { compte: compte.email, role: compte.role.code },
      });
    });

    if (suspendu) {
      await this.auth.revoquerSessions(userId);
    }
  }

  /**
   * Supprime un compte de personnel — l'icône corbeille des deux écrans.
   *
   * ELLE NE SUPPRIME QUE CE QUI N'A RIEN FAIT, et c'est le schéma qui l'impose
   * autant que la RG15. `Commission`, `Relance` et `PropositionFiche` portent
   * `onDelete: Restrict` sur leur auteur : effacer le compte ferait échouer
   * l'écriture en base — une erreur 500 sans explication — ou, si la
   * contrainte venait à sauter, orphelinerait des commissions dues et des
   * propositions validées.
   *
   * ON REFUSE DONC EN 409, EN DISANT QUOI FAIRE À LA PLACE. Un commercial qui
   * a travaillé se SUSPEND : son portefeuille et ses commissions restent
   * attachés à quelqu'un, l'écran continue de les montrer, et plus personne ne
   * se connecte avec ce compte (RG25). La corbeille ne sert qu'à retirer un
   * compte créé par erreur.
   */
  async supprimer(userId: bigint, adminId: bigint): Promise<void> {
    const compte = await this.db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: { select: { code: true } },
        _count: {
          select: {
            commissions: true,
            relances: true,
            propositionsDeposees: true,
            permissionsAccordees: true,
            etablissementsPossedes: true,
          },
        },
      },
    });

    if (!compte) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESSOURCE_INTROUVABLE,
        "Ce compte n'existe pas.",
      );
    }

    if (compte.role.code === RoleCode.superadmin) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.ACCES_REFUSE,
        'Un compte d’administrateur ne se supprime pas depuis un écran.',
      );
    }

    const attaches = [
      compte._count.commissions > 0 ? 'des commissions' : null,
      compte._count.relances > 0 ? 'des relances' : null,
      compte._count.propositionsDeposees > 0 ? 'des propositions de fiche' : null,
      compte._count.permissionsAccordees > 0 ? 'des portées accordées' : null,
      compte._count.etablissementsPossedes > 0 ? 'des fiches dont il est propriétaire' : null,
    ].filter((element): element is string => element !== null);

    if (attaches.length > 0) {
      throw new AppException(
        HttpStatus.CONFLICT,
        ERROR_CODES.CONFLIT_METIER,
        `Ce compte porte ${attaches.join(', ')} : il se suspend, il ne se supprime pas. ` +
          'Son historique doit rester rattaché à quelqu’un.',
      );
    }

    await this.db.$transaction(async (tx) => {
      /**
       * LE JOURNAL EST ÉCRIT AVANT LA SUPPRESSION, dans la même transaction.
       * `JournalAudit.user_id` est en `SetNull` sur la cible, mais l'entrée
       * porte ici l'ADMINISTRATEUR, pas le supprimé : elle survit donc, et
       * `details` garde l'adresse — la seule trace qu'il restera de ce compte.
       */
      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: 'compte.supprime',
        cibleType: 'user',
        cibleId: compte.id,
        details: { email: compte.email, role: compte.role.code },
      });

      await tx.user.delete({ where: { id: compte.id } });
    });

    // Rien à révoquer côté base : les sessions vivent dans Redis, et le
    // compte supprimé pourrait encore en avoir une ouverte.
    await this.auth.revoquerSessions(compte.id);

    this.logger.log(`Compte supprimé : ${compte.email}`);
  }

  /**
   * Réinitialise le mot de passe d'un compte de personnel.
   *
   * LES SESSIONS EN COURS SONT DÉTRUITES. Réinitialiser parce qu'un mot de
   * passe a fuité et laisser vivre la session ouverte avec lui ne protégerait
   * de rien — c'est la même exigence que la suspension (RG25).
   */
  async reinitialiser(userId: bigint, adminId: bigint) {
    const compte = await this.db.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: { select: { code: true } } },
    });

    if (!compte) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        ERROR_CODES.RESSOURCE_INTROUVABLE,
        "Ce compte n'existe pas.",
      );
    }

    /**
     * PAS SUR UN SUPERADMIN. Un administrateur qui pourrait réinitialiser le
     * mot de passe d'un autre administrateur prendrait son compte ; la
     * commande en ligne reste le chemin, et elle suppose un accès au serveur.
     */
    if (compte.role.code === RoleCode.superadmin) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.ACCES_REFUSE,
        'Le mot de passe d’un administrateur se réinitialise depuis le serveur, par « compte:creer ».',
      );
    }

    const motDePasse = this.motDePasseTireAuSort();

    await this.db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: compte.id },
        data: { passwordHash: await hash(motDePasse, { algorithm: Algorithm.Argon2id }) },
      });

      await this.audit.journaliser(tx, {
        userId: adminId,
        roleActeur: RoleCode.superadmin,
        action: 'compte.mot_de_passe_reinitialise',
        cibleType: 'user',
        cibleId: compte.id,
        details: { email: compte.email },
      });
    });

    await this.auth.revoquerSessions(compte.id);

    this.logger.log(`Mot de passe réinitialisé : ${compte.email}`);

    return { id: compte.id, email: compte.email, nom: compte.name, mot_de_passe: motDePasse };
  }

  /**
   * 24 caractères tirés au sort, en base64url.
   *
   * NI RÈGLE DE COMPLEXITÉ NI CHOIX HUMAIN : on ne juge pas de la « force »
   * d'un mot de passe composé à la hâte le jour d'une mise en service. Du
   * hasard cryptographique vaut mieux que n'importe quelle politique.
   */
  private motDePasseTireAuSort(): string {
    return randomBytes(18).toString('base64url');
  }
}

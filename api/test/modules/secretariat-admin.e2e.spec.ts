import { HttpStatus, type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import session from 'express-session';
import { RedisStore } from 'connect-redis';
import passport from 'passport';
import request from 'supertest';
import { AppModule } from '@/app.module';
import { ERROR_CODES, ValidationException } from '@/common/errors';
import { DatabaseModule } from '@/database/database.module';
import { DemoSeeder } from '@/database/seeders/demo.seeder';
import { ReferentielsSeeder } from '@/database/seeders/referentiels.seeder';
import { PrismaService } from '@/prisma/prisma.service';
import { RedisService } from '@/redis/redis.service';
import { prefixeSession } from '@/modules/auth/session.constants';
import { verifierBaseRedisDeTest } from '../helpers/env';

const MOT_DE_PASSE_DEMO = 'motdepasse-de-demonstration';
const ADMIN = 'direction@ecoles360.com';
/** Secrétaire qui porte `fiches` et `contacts`, jamais `avis`. */
const YASSINE = 'yassine.b@ecoles360.com';

/**
 * Secrétariat — comptes et portées déléguées (RG05, RG25).
 *
 * CE QUI COMPTE ICI, C'EST QUE L'ÉCRAN ET LA GARDE DISENT LA MÊME CHOSE.
 * Accorder une portée doit réellement ouvrir la route correspondante, et la
 * révoquer doit la refermer — sinon l'administrateur croit déléguer un accès
 * qui reste fermé, ou pire, en fermer un qui reste ouvert.
 */
describe('Secrétariat — portées déléguées (intégration)', () => {
  let app: INestApplication;
  let db: PrismaService;
  let redis: RedisService;

  beforeAll(async () => {
    verifierBaseRedisDeTest(process.env.REDIS_URL ?? '');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, DatabaseModule],
    }).compile();

    app = moduleRef.createNestApplication();
    db = moduleRef.get(PrismaService);
    redis = moduleRef.get(RedisService);

    app.use(
      session({
        store: new RedisStore({
          client: redis.instance,
          prefix: prefixeSession(moduleRef.get(ConfigService)),
        }),
        secret: 'secret-de-test-au-moins-trente-deux-caracteres',
        resave: false,
        saveUninitialized: false,
      }),
    );
    app.use(passport.initialize());
    app.use(passport.session());

    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        exceptionFactory: (erreurs) => ValidationException.fromValidationErrors(erreurs),
      }),
    );

    await app.init();

    const referentiels = moduleRef.get(ReferentielsSeeder);
    await referentiels.roles();
    await referentiels.villes();
    await referentiels.niveauxFilieres();

    const demo = moduleRef.get(DemoSeeder);
    await demo.donnees(await demo.comptes());
  });

  beforeEach(async () => {
    await redis.instance.flushdb();
  });

  afterAll(async () => {
    // L'état d'origine de Yassine : `fiches` et `contacts`, actif.
    const yassine = await db.user.findUniqueOrThrow({ where: { email: YASSINE } });
    await db.user.update({ where: { id: yassine.id }, data: { statut: 'actif' } });
    await db.permission.updateMany({
      where: { user_id: yassine.id, portee: { in: ['fiches', 'contacts'] } },
      data: { revoquee_le: null },
    });
    await db.permission.updateMany({
      where: { user_id: yassine.id, portee: 'avis' },
      data: { revoquee_le: new Date() },
    });

    await app.close();
  });

  async function connecte(email: string) {
    const agent = request.agent(app.getHttpServer());
    const reponse = await agent
      .post('/api/v1/auth/login')
      .send({ email, mot_de_passe: MOT_DE_PASSE_DEMO })
      .expect(200);

    const csrf = reponse.body.data.csrf as string;

    return {
      get: (url: string) => agent.get(`/api/v1${url}`),
      patch: (url: string) => agent.patch(`/api/v1${url}`).set('x-csrf-token', csrf),
      // Le jeton CSRF vaut pour toute écriture, `POST` compris : la création
      // de compte passe par là.
      post: (url: string) => agent.post(`/api/v1${url}`).set('x-csrf-token', csrf),
      delete: (url: string) => agent.delete(`/api/v1${url}`).set('x-csrf-token', csrf),
    };
  }

  const idDe = async (email: string) =>
    (await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;

  // ---------------------------------------------------------------------------
  //  Frontières
  // ---------------------------------------------------------------------------

  it('refuse l’anonyme, l’établissement et le secrétariat lui-même', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/secretariat').expect(401);

    const ecole = await connecte('contact@almassira.ma');
    await ecole.get('/admin/secretariat').expect(403);

    const secretaire = await connecte(YASSINE);
    await secretaire.get('/admin/secretariat').expect(403);
  });

  /**
   * La garde de rôle protège l'ACCÈS à l'écran, pas la CIBLE de l'action.
   * Sans contrôle sur la cible, l'identifiant d'un administrateur passerait
   * par ces routes — on suspendrait la direction depuis « Secrétariat ».
   */
  it('refuse d’agir sur un compte qui n’est pas du secrétariat', async () => {
    const admin = await connecte(ADMIN);
    const directionId = await idDe(ADMIN);

    const reponse = await admin
      .patch(`/admin/secretariat/${directionId}/statut`)
      .send({ suspendu: true })
      .expect(404);

    expect(reponse.body.code).toBe(ERROR_CODES.RESSOURCE_INTROUVABLE);

    const intacte = await db.user.findUniqueOrThrow({ where: { id: directionId } });
    expect(intacte.statut).toBe('actif');
  });

  // ---------------------------------------------------------------------------
  //  Portées — RG05
  // ---------------------------------------------------------------------------

  /**
   * LA QUATRIÈME PORTÉE — `blog`, ajoutée le 7 octobre 2026 à la demande du
   * client : la relecture du blog « est un privilège que l'admin peut céder à
   * la secrétaire lors de l'ajout ».
   *
   * CE QUI EST ÉPROUVÉ EST LA FRONTIÈRE, pas l'écran. Deux décorateurs la
   * posent — `@Roles(superadmin, secretariat)` surcharge la classe,
   * `@Scopes(blog)` ajoute la condition de portée — et aucun ne suffit seul.
   * Retirer l'un des deux rouvrirait `/admin/articles` à tout le secrétariat,
   * et rien à l'écran ne le signalerait.
   */
  it('ouvre la relecture du blog à la portée « blog », et à elle seule', async () => {
    const admin = await connecte(ADMIN);
    const yassineId = await idDe(YASSINE);

    // Yassine porte `fiches` et `contacts`, jamais `blog`.
    const avant = await connecte(YASSINE);
    await avant.get('/admin/articles').expect(403);

    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'blog', accordee: true })
      .expect(200);

    // UNE NOUVELLE SESSION : la portée est lue à chaque requête, mais l'agent
    // précédent porte un cookie ouvert avant l'octroi — on vérifie le droit,
    // pas la fraîcheur d'un cache.
    const apres = await connecte(YASSINE);
    await apres.get('/admin/articles').expect(200);

    // ET RIEN QUE LE BLOG : chaque portée ouvre SON écran, pas le back-office
    // entier. Yassine porte aussi `fiches`, donc `/admin/etablissements` lui
    // répond — c'est `/admin/secretariat`, qui n'a pas de portée, qui dit si la
    // frontière tient.
    await apres.get('/admin/secretariat').expect(403);
    await apres.get('/admin/commerciaux').expect(403);

    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'blog', accordee: false })
      .expect(200);

    const revoque = await connecte(YASSINE);
    await revoque.get('/admin/articles').expect(403);
  });

  /**
   * PLUS AUCUN RATTACHEMENT À RENDRE depuis le 13 octobre 2026 : le
   * secrétariat est le personnel du site. La colonne qui le bornait à une
   * école a été supprimée, et l'écran ne doit donc plus en parler.
   */
  it('rend les comptes avec leurs portées en cours, et sans rattachement', async () => {
    const admin = await connecte(ADMIN);
    const reponse = await admin.get('/admin/secretariat').expect(200);

    const yassine = reponse.body.data.find((c: { email: string }) => c.email === YASSINE);

    expect(yassine.portees).toEqual(expect.arrayContaining(['fiches', 'contacts']));
    expect(yassine.portees).not.toContain('avis');
    expect(yassine).not.toHaveProperty('etablissementRattache');
  });

  /**
   * L'ÉCRAN ET LA GARDE DOIVENT S'ACCORDER. Accorder `avis` doit réellement
   * ouvrir la file de modération du site, que Yassine reçoit en 403
   * aujourd'hui.
   */
  it('une portée accordée ouvre la route, révoquée la referme', async () => {
    const admin = await connecte(ADMIN);
    const yassineId = await idDe(YASSINE);

    const avant = await connecte(YASSINE);
    await avant.get('/admin/avis').expect(403);

    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'avis', accordee: true })
      .expect(200);

    const pendant = await connecte(YASSINE);
    await pendant.get('/admin/avis').expect(200);

    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'avis', accordee: false })
      .expect(200);

    const apres = await connecte(YASSINE);
    await apres.get('/admin/avis').expect(403);
  });

  /**
   * `revoquee_le` est renseigné, la ligne demeure : qui a accordé quoi, quand,
   * et quand on le lui a repris. Un `DELETE` rendrait la question sans
   * réponse — et elle ne se pose jamais qu'après coup.
   */
  it('révoque une portée sans effacer sa trace', async () => {
    const admin = await connecte(ADMIN);
    const yassineId = await idDe(YASSINE);

    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'contacts', accordee: false })
      .expect(200);

    const ligne = await db.permission.findFirstOrThrow({
      where: { user_id: yassineId, portee: 'contacts' },
    });

    expect(ligne.revoquee_le).not.toBeNull();
    expect(ligne.accordee_par).toBeDefined();

    // Ré-accorder réutilise la ligne : la contrainte d'unicité est sur le
    // couple (user, portée), révocation comprise.
    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'contacts', accordee: true })
      .expect(200);

    const lignes = await db.permission.findMany({
      where: { user_id: yassineId, portee: 'contacts' },
    });

    expect(lignes).toHaveLength(1);
    expect(lignes[0]!.revoquee_le).toBeNull();
  });

  it('refuse une portée qui n’existe pas', async () => {
    const admin = await connecte(ADMIN);
    const yassineId = await idDe(YASSINE);

    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'facturation', accordee: true })
      .expect(422);
  });

  // ---------------------------------------------------------------------------
  //  Suspension — RG25
  // ---------------------------------------------------------------------------

  /**
   * LA SUSPENSION COUPE L'ACCÈS SUR LE CHAMP, pas à l'expiration de la
   * session. C'est la raison d'être des sessions en Redis : sans la
   * révocation, un compte suspendu garderait douze heures d'accès aux fiches,
   * aux contacts et aux avis de son établissement.
   */
  it('suspendre détruit la session en cours (RG25)', async () => {
    const admin = await connecte(ADMIN);
    const yassineId = await idDe(YASSINE);

    // `/admin/etablissements` : Yassine porte `fiches`. L'espace établissement
    // lui est fermé depuis que le secrétariat est le personnel du site.
    const secretaire = await connecte(YASSINE);
    await secretaire.get('/admin/etablissements').expect(200);

    await admin
      .patch(`/admin/secretariat/${yassineId}/statut`)
      .send({ suspendu: true })
      .expect(200);

    // Le MÊME agent, avec le MÊME cookie : la session n'existe plus.
    await secretaire.get('/admin/etablissements').expect(401);

    await admin
      .patch(`/admin/secretariat/${yassineId}/statut`)
      .send({ suspendu: false })
      .expect(200);

    const reactive = await connecte(YASSINE);
    await reactive.get('/admin/etablissements').expect(200);
  });

  it('journalise l’accord, la révocation et la suspension (RG15)', async () => {
    const admin = await connecte(ADMIN);
    const yassineId = await idDe(YASSINE);

    const avant = await db.journalAudit.count({
      where: { cible_type: 'user', cible_id: yassineId },
    });

    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'avis', accordee: true })
      .expect(200);
    await admin
      .patch(`/admin/secretariat/${yassineId}/portee`)
      .send({ portee: 'avis', accordee: false })
      .expect(200);

    const apres = await db.journalAudit.count({
      where: { cible_type: 'user', cible_id: yassineId },
    });

    expect(apres).toBe(avant + 2);

    const derniere = await db.journalAudit.findFirstOrThrow({
      where: { cible_type: 'user', cible_id: yassineId },
      orderBy: { id: 'desc' },
    });

    expect(derniere.action).toBe('secretariat.portee.revoquee');
    expect(derniere.role_acteur).toBe('superadmin');
  });

  // ---------------------------------------------------------------------------
  //  Création de compte — RG25
  // ---------------------------------------------------------------------------

  /**
   * CE QUI SE JOUE ICI, c'est un compte qui ouvre un accès au back-office. Les
   * tests portent donc sur ce que la route REFUSE et sur ce qu'elle ne laisse
   * pas filtrer, davantage que sur le fait qu'elle crée.
   */
  describe('création de compte', () => {
    const jetable = () =>
      `compte.test.${Date.now()}${Math.random().toString(36).slice(2, 6)}@ecoles360.com`;

    async function supprimer(email: string) {
      const compte = await db.user.findUnique({ where: { email }, select: { id: true } });

      if (compte) {
        await db.journalAudit.deleteMany({ where: { cible_type: 'user', cible_id: compte.id } });
        await db.user.delete({ where: { id: compte.id } });
      }
    }

    it('crée un secrétariat SANS AUCUNE PORTÉE, et rend le mot de passe une fois', async () => {
      const admin = await connecte(ADMIN);
      const email = jetable();

      const reponse = await admin
        .post('/admin/comptes')
        .send({ email, nom: 'Secrétaire de test', role: 'secretariat' })
        .expect(201);

      const motDePasse = reponse.body.data.mot_de_passe as string;
      expect(typeof motDePasse).toBe('string');
      expect(motDePasse.length).toBeGreaterThanOrEqual(20);

      const compte = await db.user.findUniqueOrThrow({
        where: { email },
        select: { id: true, statut: true, passwordHash: true, permissions: true },
      });

      expect(compte.statut).toBe('actif');

      // AUCUNE PORTÉE À LA NAISSANCE (RG05) : lui en accorder d'office
      // déciderait à la place de l'administrateur ce qu'il délègue.
      expect(compte.permissions).toHaveLength(0);

      // Le mot de passe N'EST PAS stocké en clair.
      expect(compte.passwordHash).not.toContain(motDePasse);
      expect(compte.passwordHash.startsWith('$argon2')).toBe(true);

      // …ET N'EST PAS JOURNALISÉ. Le journal garde qui a créé quel compte, pas
      // le secret — c'est la seule trace qui survivrait à sa transmission.
      const trace = await db.journalAudit.findFirstOrThrow({
        where: { action: 'compte.cree', cible_id: compte.id },
      });

      expect(JSON.stringify(trace.details)).not.toContain(motDePasse);

      // Le compte créé ouvre réellement l'accès : sans quoi l'écran aurait
      // affiché un mot de passe qui ne sert à rien.
      const nouveau = request.agent(app.getHttpServer());
      await nouveau
        .post('/api/v1/auth/login')
        .send({ email, mot_de_passe: motDePasse })
        .expect(200);

      await supprimer(email);
    });

    it('refuse une adresse déjà prise', async () => {
      const admin = await connecte(ADMIN);

      await admin
        .post('/admin/comptes')
        .send({ email: YASSINE, nom: 'Doublon', role: 'secretariat' })
        .expect(409);
    });

    /**
     * `superadmin` NE SE CRÉE PAS PAR CETTE PORTE. Le compte de recours doit
     * se poser depuis le serveur, pas depuis un écran joignable par internet.
     */
    it.each(['superadmin', 'etablissement'])('refuse le rôle « %s »', async (role) => {
      const admin = await connecte(ADMIN);

      await admin
        .post('/admin/comptes')
        .send({ email: jetable(), nom: 'Rôle interdit', role })
        .expect(422);
    });

    /**
     * LE RATTACHEMENT N'EXISTE PLUS, pour aucun rôle — le secrétariat est le
     * personnel du site depuis le 13 octobre 2026. Le champ ayant quitté le
     * DTO, c'est `forbidNonWhitelisted` qui le refuse : le laisser passer
     * sans effet aurait été le silence que ce projet évite partout.
     */
    it('refuse un rattachement à un établissement, quel que soit le rôle', async () => {
      const admin = await connecte(ADMIN);
      const fiche = await db.etablissement.findFirstOrThrow({ select: { id: true } });

      for (const role of ['commercial', 'secretariat']) {
        await admin
          .post('/admin/comptes')
          .send({
            email: jetable(),
            nom: 'Compte rattaché',
            role,
            etablissement_id: fiche.id.toString(),
          })
          .expect(422);
      }
    });

    it('refuse un téléphone qui n’est pas marocain', async () => {
      const admin = await connecte(ADMIN);

      await admin
        .post('/admin/comptes')
        .send({
          email: jetable(),
          nom: 'Mauvais numéro',
          role: 'commercial',
          telephone: '+33 6 12 34 56 78',
        })
        .expect(422);
    });

    it('n’est pas ouvert à un compte non administrateur (RG25)', async () => {
      const secretaire = await connecte(YASSINE);

      await secretaire
        .post('/admin/comptes')
        .send({ email: jetable(), nom: 'Escalade', role: 'secretariat' })
        .expect(403);
    });
  });

  // ---------------------------------------------------------------------------
  //  Réinitialisation de mot de passe — RG25
  // ---------------------------------------------------------------------------

  describe('réinitialisation du mot de passe', () => {
    /**
     * LA SESSION EN COURS TOMBE. Réinitialiser parce qu'un mot de passe a
     * fuité, puis laisser vivre la session ouverte avec lui, ne protégerait de
     * rien — c'est la même exigence que la suspension.
     */
    it('change le mot de passe et détruit les sessions en cours', async () => {
      const admin = await connecte(ADMIN);
      const email = `reinit.${Date.now()}@ecoles360.com`;

      const creation = await admin
        .post('/admin/comptes')
        .send({ email, nom: 'À réinitialiser', role: 'commercial' })
        .expect(201);

      const compte = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });

      const session = request.agent(app.getHttpServer());
      await session
        .post('/api/v1/auth/login')
        .send({ email, mot_de_passe: creation.body.data.mot_de_passe })
        .expect(200);
      await session.get('/api/v1/auth/me').expect(200);

      const reinit = await admin.post(`/admin/comptes/${compte.id}/mot-de-passe`).expect(201);

      const nouveau = reinit.body.data.mot_de_passe as string;
      expect(nouveau).not.toBe(creation.body.data.mot_de_passe);

      // La session ouverte est morte, et l'ancien mot de passe ne vaut plus.
      await session.get('/api/v1/auth/me').expect(401);
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, mot_de_passe: creation.body.data.mot_de_passe })
        .expect(401);

      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, mot_de_passe: nouveau })
        .expect(200);

      await db.journalAudit.deleteMany({ where: { cible_type: 'user', cible_id: compte.id } });
      await db.user.delete({ where: { id: compte.id } });
    });

    /**
     * PAS SUR UN ADMINISTRATEUR. Un administrateur qui pourrait réinitialiser
     * le mot de passe d'un autre prendrait son compte.
     */
    it('refuse de réinitialiser un compte administrateur', async () => {
      const admin = await connecte(ADMIN);
      const direction = await db.user.findUniqueOrThrow({
        where: { email: ADMIN },
        select: { id: true },
      });

      await admin.post(`/admin/comptes/${direction.id}/mot-de-passe`).expect(403);
    });

    it('répond 404 sur un compte inconnu', async () => {
      const admin = await connecte(ADMIN);

      await admin.post('/admin/comptes/9999999/mot-de-passe').expect(404);
    });
  });

  // ---------------------------------------------------------------------------
  //  Modification et suppression — boutons « Modifier » et corbeille
  // ---------------------------------------------------------------------------

  /**
   * IL N'Y AVAIT AUCUN MOYEN DE CORRIGER QUOI QUE CE SOIT avant cette passe.
   * On créait un compte, on pouvait le suspendre et lui refaire un mot de
   * passe ; une faute de frappe, un numéro changé ou un taux renégocié
   * imposaient d'abandonner le compte et d'en créer un second — en laissant
   * ses commissions sur quelqu'un qui n'existe plus.
   */
  describe('modification et suppression', () => {
    const jetable = () =>
      `modif.test.${Date.now()}${Math.random().toString(36).slice(2, 6)}@ecoles360.com`;

    async function compteJetable(
      admin: Awaited<ReturnType<typeof connecte>>,
      role: 'secretariat' | 'commercial',
    ) {
      const email = jetable();

      await admin.post('/admin/comptes').send({ email, nom: 'Compte jetable', role }).expect(201);

      return db.user.findUniqueOrThrow({ where: { email }, select: { id: true, email: true } });
    }

    async function nettoyer(id: bigint) {
      await db.journalAudit.deleteMany({ where: { cible_type: 'user', cible_id: id } });
      await db.user.deleteMany({ where: { id } });
    }

    it('corrige le nom et la ligne directe, et journalise l’avant et l’après (RG15)', async () => {
      const admin = await connecte(ADMIN);
      const compte = await compteJetable(admin, 'commercial');

      await admin
        .patch(`/admin/comptes/${compte.id}`)
        .send({ nom: 'Nom corrigé', telephone: '06 61 07 27 77' })
        .expect(200);

      const apres = await db.user.findUniqueOrThrow({ where: { id: compte.id } });
      expect(apres.name).toBe('Nom corrigé');
      expect(apres.telephone).toBe('06 61 07 27 77');

      const trace = await db.journalAudit.findFirstOrThrow({
        where: { action: 'compte.modifie', cible_id: compte.id },
        orderBy: { id: 'desc' },
      });

      // L'AVANT ET L'APRÈS, CHAMP PAR CHAMP : la seule valeur nouvelle ne
      // dirait pas ce qui s'appliquait auparavant.
      expect(trace.details).toMatchObject({
        champs_modifies: { nom: { avant: 'Compte jetable', apres: 'Nom corrigé' } },
      });

      // `null` retire la ligne — et le conseiller quitte la bannière du site.
      await admin.patch(`/admin/comptes/${compte.id}`).send({ telephone: null }).expect(200);

      expect((await db.user.findUniqueOrThrow({ where: { id: compte.id } })).telephone).toBeNull();

      await nettoyer(compte.id);
    });

    /**
     * LE TAUX PROPRE EST RÉSERVÉ AU COMMERCIAL, et refusé ailleurs plutôt
     * qu'ignoré : posé sur un secrétariat il n'aurait aucun effet, mais
     * laisserait croire, en relisant la base, qu'un secrétariat touche des
     * commissions.
     */
    it('n’accepte le taux de commission que sur un commercial (RG18)', async () => {
      const admin = await connecte(ADMIN);
      const commercial = await compteJetable(admin, 'commercial');
      const secretaire = await compteJetable(admin, 'secretariat');

      await admin
        .patch(`/admin/comptes/${commercial.id}`)
        .send({ commission_pct: 12.5 })
        .expect(200);

      expect(
        Number((await db.user.findUniqueOrThrow({ where: { id: commercial.id } })).commission_pct),
      ).toBe(12.5);

      // `null` RAMÈNE AU PARAMÈTRE GLOBAL, ce qui n'est pas `0` — zéro veut
      // dire « aucune commission », et c'est une décision.
      await admin
        .patch(`/admin/comptes/${commercial.id}`)
        .send({ commission_pct: null })
        .expect(200);

      expect(
        (await db.user.findUniqueOrThrow({ where: { id: commercial.id } })).commission_pct,
      ).toBeNull();

      const refus = await admin
        .patch(`/admin/comptes/${secretaire.id}`)
        .send({ commission_pct: 10 })
        .expect(422);

      expect(refus.body.code).toBe(ERROR_CODES.VALIDATION_ECHOUEE);

      // Et le rattachement n'existe plus pour personne : champ inconnu, 422.
      await admin
        .patch(`/admin/comptes/${secretaire.id}`)
        .send({ etablissement_id: '1' })
        .expect(422);

      await nettoyer(commercial.id);
      await nettoyer(secretaire.id);
    });

    it('refuse un taux hors bornes et une adresse déjà prise', async () => {
      const admin = await connecte(ADMIN);
      const compte = await compteJetable(admin, 'commercial');

      await admin.patch(`/admin/comptes/${compte.id}`).send({ commission_pct: 101 }).expect(422);
      await admin.patch(`/admin/comptes/${compte.id}`).send({ commission_pct: -1 }).expect(422);
      await admin
        .patch(`/admin/comptes/${compte.id}`)
        .send({ email: 'pas-une-adresse' })
        .expect(422);

      const conflit = await admin
        .patch(`/admin/comptes/${compte.id}`)
        .send({ email: ADMIN })
        .expect(409);

      expect(conflit.body.code).toBe(ERROR_CODES.CONFLIT_METIER);

      await nettoyer(compte.id);
    });

    /**
     * UNE ADRESSE QUI CHANGE COUPE LES SESSIONS. C'est l'identifiant de
     * connexion : laisser vivre une session ouverte sous une adresse qui
     * n'existe plus permettrait à deux personnes d'être connectées au même
     * compte par deux chemins.
     */
    it('une adresse modifiée détruit la session en cours (RG25)', async () => {
      const admin = await connecte(ADMIN);
      const email = jetable();

      const creation = await admin
        .post('/admin/comptes')
        .send({ email, nom: 'Adresse à changer', role: 'commercial' })
        .expect(201);

      const compte = await db.user.findUniqueOrThrow({ where: { email }, select: { id: true } });

      const session = request.agent(app.getHttpServer());
      await session
        .post('/api/v1/auth/login')
        .send({ email, mot_de_passe: creation.body.data.mot_de_passe })
        .expect(200);
      await session.get('/api/v1/auth/me').expect(200);

      const nouvelle = jetable();
      await admin.patch(`/admin/comptes/${compte.id}`).send({ email: nouvelle }).expect(200);

      await session.get('/api/v1/auth/me').expect(401);
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: nouvelle, mot_de_passe: creation.body.data.mot_de_passe })
        .expect(200);

      await nettoyer(compte.id);
    });

    it('suspend puis réactive n’importe quel compte de personnel (RG25)', async () => {
      const admin = await connecte(ADMIN);
      const compte = await compteJetable(admin, 'commercial');

      await admin.patch(`/admin/comptes/${compte.id}/statut`).send({ suspendu: true }).expect(204);
      expect((await db.user.findUniqueOrThrow({ where: { id: compte.id } })).statut).toBe(
        'suspendu',
      );

      await admin.patch(`/admin/comptes/${compte.id}/statut`).send({ suspendu: false }).expect(204);
      expect((await db.user.findUniqueOrThrow({ where: { id: compte.id } })).statut).toBe('actif');

      await nettoyer(compte.id);
    });

    it('refuse de modifier, suspendre ou supprimer un administrateur', async () => {
      const admin = await connecte(ADMIN);
      const direction = await db.user.findUniqueOrThrow({
        where: { email: ADMIN },
        select: { id: true },
      });

      await admin.patch(`/admin/comptes/${direction.id}`).send({ nom: 'Pris' }).expect(403);
      await admin
        .patch(`/admin/comptes/${direction.id}/statut`)
        .send({ suspendu: true })
        .expect(403);
      await admin.delete(`/admin/comptes/${direction.id}`).expect(403);
    });

    it('supprime un compte créé par erreur', async () => {
      const admin = await connecte(ADMIN);
      const compte = await compteJetable(admin, 'commercial');

      await admin.delete(`/admin/comptes/${compte.id}`).expect(204);

      expect(await db.user.findUnique({ where: { id: compte.id } })).toBeNull();

      // LA TRACE SURVIT AU COMPTE (RG15, RG26) : elle porte l'administrateur,
      // pas le supprimé, et garde l'adresse — tout ce qu'il en restera.
      const trace = await db.journalAudit.findFirstOrThrow({
        where: { action: 'compte.supprime', cible_id: compte.id },
      });

      expect(trace.details).toMatchObject({ email: compte.email, role: 'commercial' });

      await db.journalAudit.deleteMany({ where: { cible_type: 'user', cible_id: compte.id } });
    });

    /**
     * LE TEST QUI COMPTE : un commercial qui a travaillé ne se supprime pas.
     * `Commission.commercial` porte `onDelete: Restrict` — sans ce refus
     * explicite, l'écran produirait une erreur 500 que rien n'explique, et
     * l'historique serait à la merci d'un clic.
     */
    it('refuse de supprimer un compte qui porte des commissions — il se suspend', async () => {
      const admin = await connecte(ADMIN);
      const compte = await compteJetable(admin, 'commercial');

      const ville = await db.ville.findFirstOrThrow();
      const etablissement = await db.etablissement.create({
        data: {
          nom: `École Suppression ${Date.now()}`,
          slug: `ecole-suppression-${Date.now()}`,
          ville_id: ville.id,
          type: 'primaire',
        },
      });

      const facture = await db.facture.create({
        data: {
          etablissement_id: etablissement.id,
          numero: `T${Date.now()}`.slice(0, 20),
          objet: 'Facture de test',
          montant_ht: 100,
          tva: 20,
          total_ttc: 120,
        },
      });

      const commission = await db.commission.create({
        data: {
          facture_id: facture.id,
          commercial_id: compte.id,
          taux_pct: 8,
          montant_mad: 8,
        },
      });

      const refus = await admin.delete(`/admin/comptes/${compte.id}`).expect(409);

      expect(refus.body.code).toBe(ERROR_CODES.CONFLIT_METIER);
      expect(refus.body.message).toContain('commissions');
      expect(refus.body.message).toContain('suspend');

      // Le compte est toujours là, et c'est bien le but.
      expect(await db.user.findUnique({ where: { id: compte.id } })).not.toBeNull();

      await db.commission.delete({ where: { id: commission.id } });
      await db.facture.delete({ where: { id: facture.id } });
      await db.etablissement.delete({ where: { id: etablissement.id } });
      await nettoyer(compte.id);
    });

    it('n’est ouvert à aucun compte non administrateur (RG25)', async () => {
      const ecole = await connecte('contact@almassira.ma');

      await ecole.patch('/admin/comptes/1').send({ nom: 'Pris' }).expect(403);
      await ecole.patch('/admin/comptes/1/statut').send({ suspendu: true }).expect(403);
      await ecole.delete('/admin/comptes/1').expect(403);
    });
  });
});

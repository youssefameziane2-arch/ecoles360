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

/**
 * Paiement à la vue — RG12.
 *
 * TROIS CHOSES DOIVENT TENIR, et aucune n'était éprouvée avant cette passe
 * puisqu'aucune ligne de code n'alimentait `paiements_vue` : le COMPTAGE suit
 * les affichages réels de la page profil, le PLAFOND n'est jamais dépassé, et
 * la FACTURE porte le compteur et non un nombre venu de la requête.
 *
 * LE COMPTAGE EST DÉLIBÉRÉMENT ASYNCHRONE : la consultation d'une fiche ne
 * doit pas attendre une écriture de facturation. Les assertions passent donc
 * par `attendreCompteur`, qui scrute la base — comparer juste après la réponse
 * HTTP testerait une course, pas une règle.
 */
describe('Paiement à la vue (intégration)', () => {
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
    await referentiels.parametresFacturation();

    const demo = moduleRef.get(DemoSeeder);
    await demo.donnees(await demo.comptes());
  });

  beforeEach(async () => {
    await redis.instance.flushdb();
  });

  afterAll(async () => {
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
      post: (url: string) => agent.post(`/api/v1${url}`).set('x-csrf-token', csrf),
      patch: (url: string) => agent.patch(`/api/v1${url}`).set('x-csrf-token', csrf),
      delete: (url: string) => agent.delete(`/api/v1${url}`).set('x-csrf-token', csrf),
    };
  }

  type Admin = Awaited<ReturnType<typeof connecte>>;

  /** Fiche neuve, sans contrat — la base n'est pas remise à zéro. */
  async function ficheNeuve(admin: Admin) {
    const ville = await db.ville.findFirstOrThrow();
    const reponse = await admin
      .post('/admin/etablissements')
      .send({
        nom: `École Vues ${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
        ville_id: Number(ville.id),
        type: 'primaire',
      })
      .expect(201);

    return reponse.body.data as { id: string; slug: string };
  }

  /**
   * Fiche publiée, donc consultable — et c'est la seule page qui compte une
   * vue.
   *
   * ELLE PASSE PAR L'ESSAI GRATUIT (RG13), pas par une facture encaissée : la
   * RG14 subordonne la publication à un ABONNEMENT, et un contrat au paiement
   * à la vue n'a rien à encaisser AVANT d'être publié — il n'y a pas de vue à
   * facturer sur une page que personne ne peut ouvrir. L'arbitrage appartient
   * au client (voir B-62) ; ce test ne le tranche pas et emprunte le chemin
   * déjà prévu.
   */
  async function fichePubliee(admin: Admin) {
    const fiche = await ficheNeuve(admin);

    await admin.post(`/admin/etablissements/${fiche.id}/essai-gratuit`).expect(204);
    await admin
      .patch(`/admin/etablissements/${fiche.id}/statut`)
      .send({ statut: 'validee' })
      .expect(204);

    return fiche;
  }

  /** Consulte la page profil, comme un parent. */
  const consulter = (slug: string) =>
    request(app.getHttpServer()).get(`/api/v1/etablissements/${slug}`).expect(200);

  /**
   * Attend que le compteur atteigne la valeur visée, puis le rend.
   *
   * SANS CETTE ATTENTE, LE TEST MESURERAIT LA VITESSE DE LA MACHINE. Le
   * comptage est lancé sans `await` par la consultation ; relire la base
   * aussitôt après la réponse HTTP renverrait l'ancienne valeur une fois sur
   * deux. Le délai borné échoue franchement si le comptage n'a pas lieu.
   */
  async function attendreCompteur(paiementVueId: bigint, attendu: number): Promise<number> {
    for (let essai = 0; essai < 80; essai += 1) {
      const ligne = await db.paiementVue.findUniqueOrThrow({
        where: { id: paiementVueId },
        select: { compteur_mois_courant: true },
      });

      if (ligne.compteur_mois_courant >= attendu) return ligne.compteur_mois_courant;

      await new Promise((resoudre) => setTimeout(resoudre, 25));
    }

    const finale = await db.paiementVue.findUniqueOrThrow({
      where: { id: paiementVueId },
      select: { compteur_mois_courant: true },
    });

    return finale.compteur_mois_courant;
  }

  /** Pose une valeur de paramètre le temps d'un test, et rend la remise en état. */
  async function parametre(cle: string, valeur: string) {
    const avant = await db.parametreFacturation.findUniqueOrThrow({ where: { cle } });

    await db.parametreFacturation.update({ where: { cle }, data: { valeur } });

    return () => db.parametreFacturation.update({ where: { cle }, data: { valeur: avant.valeur } });
  }

  // ---------------------------------------------------------------------------
  //  Ouverture du contrat
  // ---------------------------------------------------------------------------

  it('ouvre un contrat sur le mois en cours, et refuse le second', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await ficheNeuve(admin);

    const contrat = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 500 })
      .expect(201);

    const mois = new Date();
    expect(contrat.body.data.periode).toBe(
      `${mois.getUTCFullYear()}-${String(mois.getUTCMonth() + 1).padStart(2, '0')}`,
    );
    expect(contrat.body.data.compteur_mois_courant).toBe(0);

    const refus = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 10, plafond_mensuel: 100 })
      .expect(409);

    expect(refus.body.code).toBe(ERROR_CODES.CONFLIT_METIER);
  });

  /**
   * LE PLANCHER NE SE VÉRIFIE PAS QU'À L'ÉCRAN. C'est un commercial qui
   * saisit ce prix, et un contrôle laissé au navigateur se contourne avec la
   * console. Au-dessus, rien ne le bride — la borne n'existe que par le bas.
   */
  it('refuse un prix sous le plancher, accepte au-dessus', async () => {
    const admin = await connecte(ADMIN);
    const retablir = await parametre('plancher_vue_mad', '6');

    try {
      const trop = await ficheNeuve(admin);
      const refus = await admin
        .post(`/admin/etablissements/${trop.id}/paiement-vue`)
        .send({ prix_unitaire_mad: 5, plafond_mensuel: 100 })
        .expect(422);

      expect(refus.body.code).toBe(ERROR_CODES.VALIDATION_ECHOUEE);
      expect(refus.body.message).toContain('plancher');

      const assez = await ficheNeuve(admin);
      await admin
        .post(`/admin/etablissements/${assez.id}/paiement-vue`)
        .send({ prix_unitaire_mad: 6, plafond_mensuel: 100 })
        .expect(201);
    } finally {
      await retablir();
    }
  });

  it('refuse un plafond absent, nul ou fractionnaire', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await ficheNeuve(admin);

    await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8 })
      .expect(422);

    await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 0 })
      .expect(422);

    await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 1.5 })
      .expect(422);
  });

  // ---------------------------------------------------------------------------
  //  Comptage — le cœur de la RG12
  // ---------------------------------------------------------------------------

  it('compte les affichages de la page profil, et eux seuls', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await fichePubliee(admin);

    const contrat = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 500 })
      .expect(201);

    const contratId = BigInt(contrat.body.data.id);

    await consulter(fiche.slug);
    expect(await attendreCompteur(contratId, 1)).toBe(1);

    await consulter(fiche.slug);
    expect(await attendreCompteur(contratId, 2)).toBe(2);

    /**
     * UNE RECHERCHE N'EST PAS UNE VUE. La maquette facture « les vues réelles
     * de la page profil » : compter l'apparition d'une fiche dans une liste de
     * résultats multiplierait la facture par le nombre de parents qui ne l'ont
     * même pas ouverte.
     */
    await request(app.getHttpServer())
      .get('/api/v1/etablissements')
      .query({ q: fiche.slug })
      .expect(200);

    await new Promise((resoudre) => setTimeout(resoudre, 150));

    expect(
      (
        await db.paiementVue.findUniqueOrThrow({
          where: { id: contratId },
          select: { compteur_mois_courant: true },
        })
      ).compteur_mois_courant,
    ).toBe(2);
  });

  /**
   * LE TEST QUI COMPTE : « comptage plafonné par mois, JAMAIS dépassé »
   * (RG12). Sans borne au moment d'incrémenter, une école découvrirait à la
   * fin du mois une facture qu'elle n'a pas acceptée.
   */
  it('ne dépasse jamais le plafond, et prévient une seule fois', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await fichePubliee(admin);

    const contrat = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 2 })
      .expect(201);

    const contratId = BigInt(contrat.body.data.id);
    const { nom } = await db.etablissement.findUniqueOrThrow({
      where: { id: BigInt(fiche.id) },
      select: { nom: true },
    });

    for (let vue = 0; vue < 5; vue += 1) {
      await consulter(fiche.slug);
    }

    expect(await attendreCompteur(contratId, 2)).toBe(2);

    // Le temps que d'éventuelles écritures en trop se produisent — c'est bien
    // leur ABSENCE qu'on vérifie.
    await new Promise((resoudre) => setTimeout(resoudre, 300));

    const ligne = await db.paiementVue.findUniqueOrThrow({ where: { id: contratId } });
    expect(ligne.compteur_mois_courant).toBe(2);

    /**
     * UNE SEULE ALERTE PAR DESTINATAIRE, malgré trois vues au-delà du
     * plafond. Elle part à l'égalité exacte : les appels suivants lisent un
     * compteur déjà au plafond et sortent avant d'écrire. Sans cela,
     * l'administration recevrait une notification par consultation — et
     * cesserait de les lire.
     */
    const administrateurs = await db.user.count({
      where: { statut: 'actif', role: { code: 'superadmin' } },
    });

    const alertes = await db.notification.count({
      where: { type: 'plafond_vue_atteint', contenu: { contains: nom } },
    });

    expect(alertes).toBe(administrateurs);
  });

  it('cesse de compter une fois le contrat suspendu, sans effacer le compteur', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await fichePubliee(admin);

    const contrat = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 500 })
      .expect(201);

    const contratId = BigInt(contrat.body.data.id);

    await consulter(fiche.slug);
    expect(await attendreCompteur(contratId, 1)).toBe(1);

    await admin.delete(`/admin/etablissements/${fiche.id}/paiement-vue`).expect(204);

    await consulter(fiche.slug);
    await new Promise((resoudre) => setTimeout(resoudre, 200));

    const ligne = await db.paiementVue.findUniqueOrThrow({ where: { id: contratId } });

    // SUSPENDRE N'EFFACE RIEN : la vue déjà comptée reste due, et sa facture
    // reste à émettre.
    expect(ligne.compteur_mois_courant).toBe(1);
    expect(ligne.statut).toBe('suspendu');

    await admin.delete(`/admin/etablissements/${fiche.id}/paiement-vue`).expect(404);
  });

  // ---------------------------------------------------------------------------
  //  Facture des vues
  // ---------------------------------------------------------------------------

  it('facture le compteur, jamais un nombre venu de la requête', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await fichePubliee(admin);

    const contrat = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 500 })
      .expect(201);

    const contratId = BigInt(contrat.body.data.id);

    await consulter(fiche.slug);
    await consulter(fiche.slug);
    await consulter(fiche.slug);
    expect(await attendreCompteur(contratId, 3)).toBe(3);

    const avant = await admin.get(`/admin/etablissements/${fiche.id}/paiements-vue`).expect(200);
    const apercu = avant.body.data[0].apercu;

    expect(avant.body.data[0].vues_facturables).toBe(3);
    expect(avant.body.data[0].periode_courante).toBe(true);

    const facture = await admin
      .post(`/admin/paiements-vue/${contrat.body.data.id}/facture`)
      .send({})
      .expect(201);

    // 3 vues × 8 MAD = 24 HT ; TVA 20 % = 4,80 ; TTC = 28,80.
    expect(Number(facture.body.data.montant_ht)).toBe(24);
    expect(Number(facture.body.data.tva)).toBe(4.8);
    expect(Number(facture.body.data.total_ttc)).toBe(28.8);
    expect(facture.body.data.numero).toMatch(/^F\d{4}-\d{6}$/);
    expect(facture.body.data.objet).toContain('3 vue(s)');

    // L'APERÇU EST UNE PROMESSE, comme sur l'abonnement : il s'affiche sous le
    // bouton qui émet, et une facture qui en diffère ferait signer une pièce
    // comptable qu'on n'a pas lue.
    expect(Number(apercu.montant_ht)).toBe(Number(facture.body.data.montant_ht));
    expect(Number(apercu.total_ttc)).toBe(Number(facture.body.data.total_ttc));

    const refus = await admin
      .post(`/admin/paiements-vue/${contrat.body.data.id}/facture`)
      .send({})
      .expect(409);

    expect(refus.body.message).toContain('déjà');
  });

  it('refuse de facturer une période sans aucune vue', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await ficheNeuve(admin);

    const contrat = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 500 })
      .expect(201);

    const refus = await admin
      .post(`/admin/paiements-vue/${contrat.body.data.id}/facture`)
      .send({})
      .expect(409);

    expect(refus.body.message).toContain('Aucune vue');
  });

  /**
   * LE PLAFOND EST REPRIS À LA FACTURATION. Le comptage le respecte déjà ;
   * le reprendre ici protège le client du jour où un plafond est abaissé
   * après coup, ou d'un compteur abîmé par une reprise de données. La RG12
   * dit « jamais dépassé », pas « rarement ».
   */
  it('borne la facture au plafond même si le compteur le dépasse', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await ficheNeuve(admin);

    const contrat = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 10, plafond_mensuel: 4 })
      .expect(201);

    await db.paiementVue.update({
      where: { id: BigInt(contrat.body.data.id) },
      data: { compteur_mois_courant: 99 },
    });

    const facture = await admin
      .post(`/admin/paiements-vue/${contrat.body.data.id}/facture`)
      .send({})
      .expect(201);

    // 4 vues au plus × 10 MAD = 40 HT, et non 990.
    expect(Number(facture.body.data.montant_ht)).toBe(40);
  });

  // ---------------------------------------------------------------------------
  //  Commission — RG18, taux propre au commercial
  // ---------------------------------------------------------------------------

  /**
   * LE TAUX PROPRE L'EMPORTE SUR LE PARAMÈTRE GLOBAL, et c'est tout l'intérêt
   * de l'avoir posé par personne : la maquette « Commerciaux » montre 8 % pour
   * l'un et 10 % pour l'autre. Le paramètre global n'est plus un taux mais un
   * DÉFAUT — celui qui s'applique à qui n'a rien négocié.
   */
  it('commissionne au taux du commercial, à défaut au taux global', async () => {
    const admin = await connecte(ADMIN);

    const commercial = await db.user.findFirstOrThrow({
      where: { role: { code: 'commercial' } },
      select: { id: true, commission_pct: true },
    });

    const tauxGlobal = Number(
      (await db.parametreFacturation.findUniqueOrThrow({ where: { cle: 'commission_pct' } }))
        .valeur,
    );

    const tauxPropre = tauxGlobal + 5;

    const facturer = async () => {
      const fiche = await ficheNeuve(admin);

      const prospect = await db.prospect.create({
        data: {
          etablissement_nom: 'Apport commercial',
          contact_nom: 'Contact',
          telephone: '06 00 00 00 00',
          commercial_id: commercial.id,
          etablissement_id: BigInt(fiche.id),
        },
      });

      const contrat = await admin
        .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
        .send({ prix_unitaire_mad: 10, plafond_mensuel: 100 })
        .expect(201);

      await db.paiementVue.update({
        where: { id: BigInt(contrat.body.data.id) },
        data: { compteur_mois_courant: 20 },
      });

      const facture = await admin
        .post(`/admin/paiements-vue/${contrat.body.data.id}/facture`)
        .send({})
        .expect(201);

      return {
        commission: await db.commission.findFirstOrThrow({
          where: { facture_id: BigInt(facture.body.data.id) },
        }),
        nettoyer: () => db.prospect.delete({ where: { id: prospect.id } }),
      };
    };

    // Sans taux propre : le compte suit le paramètre global.
    await db.user.update({ where: { id: commercial.id }, data: { commission_pct: null } });
    const parDefaut = await facturer();

    expect(Number(parDefaut.commission.taux_pct)).toBe(tauxGlobal);
    // 20 vues × 10 MAD = 200 HT.
    expect(Number(parDefaut.commission.montant_mad)).toBeCloseTo(200 * (tauxGlobal / 100), 2);
    expect(parDefaut.commission.statut).toBe('a_valider');

    // Avec un taux propre : c'est lui qui s'applique.
    await db.user.update({ where: { id: commercial.id }, data: { commission_pct: tauxPropre } });
    const propre = await facturer();

    expect(Number(propre.commission.taux_pct)).toBe(tauxPropre);
    expect(Number(propre.commission.montant_mad)).toBeCloseTo(200 * (tauxPropre / 100), 2);

    await parDefaut.nettoyer();
    await propre.nettoyer();
    await db.user.update({
      where: { id: commercial.id },
      data: { commission_pct: commercial.commission_pct },
    });
  });

  // ---------------------------------------------------------------------------
  //  Fiche indisponible — crédits de visibilité épuisés
  // ---------------------------------------------------------------------------

  /**
   * LA FICHE N'EST PAS INTROUVABLE, ELLE EST INDISPONIBLE. La maquette prévoit
   * un écran dédié qui nomme l'établissement ; répondre 404 dirait qu'il
   * n'existe pas, et un parent conclurait à une fermeture.
   *
   * L'ABONNEMENT EXPIRÉ FAIT PARTIE DU SCÉNARIO, il n'est pas un détail de
   * montage : tant qu'un abonnement court, la visibilité est payée et la fiche
   * reste entière, quel que soit le compteur de vues.
   */
  it('sert un écran d’indisponibilité quand la visibilité achetée est épuisée', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await fichePubliee(admin);

    await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 1 })
      .expect(201);

    // Tant que l'essai court, le plafond atteint ne cache rien.
    await consulter(fiche.slug);

    const avant = await request(app.getHttpServer())
      .get(`/api/v1/etablissements/${fiche.slug}`)
      .expect(200);

    expect(avant.body.data.indisponible).toBeUndefined();
    expect(avant.body.data.cycles).toBeDefined();

    await db.abonnement.updateMany({
      where: { etablissement_id: BigInt(fiche.id) },
      data: { statut: 'expire' },
    });

    const apres = await request(app.getHttpServer())
      .get(`/api/v1/etablissements/${fiche.slug}`)
      .expect(200);

    const { nom } = await db.etablissement.findUniqueOrThrow({
      where: { id: BigInt(fiche.id) },
      select: { nom: true },
    });

    expect(apres.body.data.indisponible).toBe(true);
    expect(apres.body.data.nom).toBe(nom);

    // L'identité suffit à nommer l'établissement ; le contenu de la fiche,
    // lui, n'est plus servi — c'est ce qui n'est plus payé.
    expect(apres.body.data.cycles).toBeUndefined();
    expect(apres.body.data.photos).toBeUndefined();
  });

  it('ne compte aucune vue pour un écran d’indisponibilité', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await fichePubliee(admin);

    const contrat = await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 1 })
      .expect(201);

    const contratId = BigInt(contrat.body.data.id);

    await consulter(fiche.slug);
    expect(await attendreCompteur(contratId, 1)).toBe(1);

    await db.abonnement.updateMany({
      where: { etablissement_id: BigInt(fiche.id) },
      data: { statut: 'expire' },
    });

    for (let essai = 0; essai < 3; essai += 1) {
      await consulter(fiche.slug);
    }

    // Le temps que d'éventuelles écritures se produisent — c'est leur absence
    // qu'on vérifie.
    await new Promise((resoudre) => setTimeout(resoudre, 300));

    const ligne = await db.paiementVue.findUniqueOrThrow({ where: { id: contratId } });

    // FACTURER UNE PAGE QU'ON NE SERT PAS serait facturer deux fois le
    // franchissement du plafond.
    expect(ligne.compteur_mois_courant).toBe(1);
  });

  /**
   * LA LIMITE VAUT POUR LES DEUX FORMULES — décision du client du 4 décembre
   * 2026 : « la limite doit correspondre aux deux types d'abonnement, par vue
   * et par durée ». Une école qui ne paie plus à la durée est masquée comme
   * celle qui a consommé ses vues, et sans aucun contrat au paiement à la vue.
   */
  it('masque aussi la fiche dont l’abonnement est échu, sans contrat au paiement à la vue', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await fichePubliee(admin);

    const entiere = await request(app.getHttpServer())
      .get(`/api/v1/etablissements/${fiche.slug}`)
      .expect(200);

    expect(entiere.body.data.indisponible).toBeUndefined();

    // L'ÉCHÉANCE, PAS LE STATUT : aucun traitement ne passe un abonnement à
    // `expire`, et une ligne échue reste `actif` en base indéfiniment.
    await db.abonnement.updateMany({
      where: { etablissement_id: BigInt(fiche.id) },
      data: { echeance: new Date(Date.now() - 24 * 3600 * 1000) },
    });

    const masquee = await request(app.getHttpServer())
      .get(`/api/v1/etablissements/${fiche.slug}`)
      .expect(200);

    expect(masquee.body.data.indisponible).toBe(true);
  });

  /**
   * RIEN D'ACHETÉ N'EST PAS UNE LIMITE ATTEINTE. Une fiche publiée sans aucun
   * contrat relève de la RG14 au moment de PUBLIER, pas d'une visibilité
   * consommée après coup. La masquer inventerait une règle que personne n'a
   * demandée — et ferait disparaître du site des fiches que l'administration
   * a délibérément validées.
   */
  it('laisse entière une fiche qui n’a jamais eu de contrat', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await ficheNeuve(admin);

    /**
     * PAS PAR L'API : la RG14 refuse de valider une fiche sans abonnement
     * encaissé et répond 409 — la route a été essayée, elle tient. Une fiche
     * publiée sans aucun contrat ne peut donc venir que d'un ensemencement
     * direct, et c'est le cas de plusieurs fiches de démonstration. Ce sont
     * exactement celles-là qu'il ne faut pas masquer.
     */
    await db.etablissement.update({
      where: { id: BigInt(fiche.id) },
      data: { statut: 'validee' },
    });

    const reponse = await request(app.getHttpServer())
      .get(`/api/v1/etablissements/${fiche.slug}`)
      .expect(200);

    expect(reponse.body.data.indisponible).toBeUndefined();
    expect(reponse.body.data.cycles).toBeDefined();
  });

  /**
   * PRÉVENIR AVANT LA COUPURE, et une seule fois. Le client a demandé qu'on
   * rappelle l'école « quand l'épuisement des vues s'approche » : l'alerte de
   * plafond atteint arrive quand la fiche est déjà masquée, elle constate au
   * lieu de prévenir.
   */
  it('prévient l’école à l’approche du plafond, une seule fois', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await fichePubliee(admin);

    const remettre = await parametre('rappel_vues_pct', '50');

    try {
      await admin
        .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
        .send({ prix_unitaire_mad: 8, plafond_mensuel: 4 })
        .expect(201);

      const contratId = BigInt(
        (
          await db.paiementVue.findFirstOrThrow({
            where: { etablissement_id: BigInt(fiche.id) },
            select: { id: true },
          })
        ).id,
      );

      const { nom } = await db.etablissement.findUniqueOrThrow({
        where: { id: BigInt(fiche.id) },
        select: { nom: true },
      });

      // SUR L'ADMINISTRATION, pas sur l'école : la fiche vient d'être créée
      // et n'a pas encore de propriétaire (RG04). Le nom la distingue des
      // rappels portant sur d'autres établissements.
      const compte = () =>
        db.notification.count({
          where: { type: 'plafond_vue_proche', contenu: { contains: nom } },
        });

      // Une vue sur quatre : sous le seuil de moitié, rien ne part.
      await consulter(fiche.slug);
      expect(await attendreCompteur(contratId, 1)).toBe(1);
      await new Promise((resoudre) => setTimeout(resoudre, 250));
      expect(await compte()).toBe(0);

      // La deuxième atteint le seuil : le rappel part.
      await consulter(fiche.slug);
      expect(await attendreCompteur(contratId, 2)).toBe(2);
      await new Promise((resoudre) => setTimeout(resoudre, 350));
      expect(await compte()).toBe(1);

      // Les suivantes passent au-dessus sans rien redéclencher.
      await consulter(fiche.slug);
      expect(await attendreCompteur(contratId, 3)).toBe(3);
      await new Promise((resoudre) => setTimeout(resoudre, 350));
      expect(await compte()).toBe(1);
    } finally {
      await remettre();
    }
  });

  // ---------------------------------------------------------------------------
  //  Frontières
  // ---------------------------------------------------------------------------

  it('refuse un compte non administrateur (RG25)', async () => {
    const ecole = await connecte('contact@almassira.ma');

    await ecole.get('/admin/etablissements/1/paiements-vue').expect(403);
    await ecole
      .post('/admin/etablissements/1/paiement-vue')
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 100 })
      .expect(403);
    await ecole.delete('/admin/etablissements/1/paiement-vue').expect(403);
  });

  it('refuse un attribut de plateforme dans la charge utile (RG27)', async () => {
    const admin = await connecte(ADMIN);
    const fiche = await ficheNeuve(admin);

    await admin
      .post(`/admin/etablissements/${fiche.id}/paiement-vue`)
      .send({ prix_unitaire_mad: 8, plafond_mensuel: 100, compteur_mois_courant: 9999 })
      .expect(422);
  });
});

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
const COMMERCIAL = 'younes.c@ecoles360.com';

/**
 * CRM — pipeline commercial d'écoles360 (RG17, RG18).
 *
 * CE QUI EST ÉPROUVÉ ICI, C'EST LA PROPRIÉTÉ D'UN DOSSIER. Un prospect
 * appartient à un commercial, et cette appartenance commande la commission
 * (RG18) : si un vendeur pouvait voir ou toucher le portefeuille d'un
 * collègue, le conflit ne se découvrirait qu'au moment de payer.
 *
 * À NE PAS CONFONDRE AVEC `Lead`, qui est le prospect d'une ÉCOLE — un parent
 * — et dont la RG23 réserve l'accès à son titulaire.
 */
describe('CRM commercial (intégration)', () => {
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
    // Le taux de commission global : l'écran « Commerciaux » dit quel taux
    // s'applique à qui, et le défaut vient de ce paramètre (RG18).
    await referentiels.parametresFacturation();

    const demo = moduleRef.get(DemoSeeder);
    const comptes = await demo.comptes();
    const { almassira } = await demo.donnees(comptes);
    await demo.leads(almassira, comptes.etablissement);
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
    };
  }

  /** Un prospect jetable, confié au commercial de démonstration. */
  async function prospectJetable(commercialId: bigint | null) {
    return db.prospect.create({
      data: {
        etablissement_nom: `Prospect Test ${Date.now()}${Math.random().toString(36).slice(2, 5)}`,
        contact_nom: 'Contact de test',
        telephone: '06 00 00 00 00',
        commercial_id: commercialId,
      },
    });
  }

  const commercialDemo = () =>
    db.user.findUniqueOrThrow({ where: { email: COMMERCIAL }, select: { id: true } });

  // ---------------------------------------------------------------------------
  //  Portée — RG18 commande la commission, donc la propriété commande tout
  // ---------------------------------------------------------------------------

  it('un commercial ne voit que son portefeuille, l’administration voit tout', async () => {
    const { id } = await commercialDemo();
    await prospectJetable(id);
    await prospectJetable(null); // sans propriétaire : personne ne le voit côté commercial

    const admin = await connecte(ADMIN);
    const commercial = await connecte(COMMERCIAL);

    const compter = (corps: { data: { prospects: unknown[] }[] }) =>
      corps.data.reduce((total, colonne) => total + colonne.prospects.length, 0);

    const vuAdmin = compter((await admin.get('/crm/pipeline').expect(200)).body);
    const vuCommercial = compter((await commercial.get('/crm/pipeline').expect(200)).body);

    expect(vuAdmin).toBeGreaterThan(vuCommercial);

    // Chaque prospect rendu au commercial porte bien son nom.
    const colonnes = (await commercial.get('/crm/pipeline').expect(200)).body.data as {
      prospects: { commercial: { id: string } | null }[];
    }[];

    for (const colonne of colonnes) {
      for (const prospect of colonne.prospects) {
        expect(prospect.commercial?.id).toBe(id.toString());
      }
    }
  });

  /**
   * 404 ET NON 403 : confirmer l'existence d'un prospect qu'on n'a pas le
   * droit de voir révélerait déjà le portefeuille d'un collègue.
   */
  it('refuse en 404 le prospect d’un autre, sans rien écrire', async () => {
    const autre = await prospectJetable(null);
    const commercial = await connecte(COMMERCIAL);

    const refus = await commercial
      .patch(`/crm/prospects/${autre.id}/statut`)
      .send({ statut: 'perdu' })
      .expect(404);

    expect(refus.body.code).toBe(ERROR_CODES.RESSOURCE_INTROUVABLE);

    const intact = await db.prospect.findUniqueOrThrow({ where: { id: autre.id } });
    expect(intact.statut_pipeline).toBe('nouveau');
  });

  it('refuse l’établissement et le secrétariat (RG25)', async () => {
    const ecole = await connecte('contact@almassira.ma');
    await ecole.get('/crm/pipeline').expect(403);

    const secretaire = await connecte('sara.s@ecoles360.com');
    await secretaire.get('/crm/pipeline').expect(403);
  });

  // ---------------------------------------------------------------------------
  //  Pipeline — RG17
  // ---------------------------------------------------------------------------

  it('rend les six colonnes, même vides', async () => {
    const admin = await connecte(ADMIN);
    const reponse = await admin.get('/crm/pipeline').expect(200);

    expect(reponse.body.data.map((c: { statut: string }) => c.statut)).toEqual([
      'nouveau',
      'a_contacter',
      'chaud',
      'relance',
      'transforme',
      'perdu',
    ]);
  });

  /**
   * « transformé » SIGNIFIE QU'UNE FICHE EXISTE. Le poser à la main laisserait
   * un prospect transformé sans établissement en face, et la commission de la
   * RG18 n'aurait rien à quoi se rattacher.
   */
  it('refuse de poser « transformé » à la main', async () => {
    const { id } = await commercialDemo();
    const prospect = await prospectJetable(id);
    const commercial = await connecte(COMMERCIAL);

    const refus = await commercial
      .patch(`/crm/prospects/${prospect.id}/statut`)
      .send({ statut: 'transforme' })
      .expect(422);

    expect(refus.body.message).toContain('fiche');
  });

  it('fait avancer un prospect et le journalise (RG15)', async () => {
    const { id } = await commercialDemo();
    const prospect = await prospectJetable(id);
    const commercial = await connecte(COMMERCIAL);

    await commercial
      .patch(`/crm/prospects/${prospect.id}/statut`)
      .send({ statut: 'chaud' })
      .expect(204);

    const apres = await db.prospect.findUniqueOrThrow({ where: { id: prospect.id } });
    expect(apres.statut_pipeline).toBe('chaud');

    const trace = await db.journalAudit.findFirstOrThrow({
      where: { action: 'prospect.statut', cible_id: prospect.id },
    });
    expect((trace.details as { vers: string }).vers).toBe('chaud');
  });

  // ---------------------------------------------------------------------------
  //  Relances — RG17
  // ---------------------------------------------------------------------------

  /**
   * Un prospect qu'on vient d'appeler n'est plus « nouveau » : le laisser dans
   * cette colonne ferait mentir le pipeline sur ce qui reste à traiter.
   */
  it('sort de « nouveau » dès la première relance', async () => {
    const { id } = await commercialDemo();
    const prospect = await prospectJetable(id);
    const commercial = await connecte(COMMERCIAL);

    expect(prospect.statut_pipeline).toBe('nouveau');

    await commercial
      .post(`/crm/prospects/${prospect.id}/relances`)
      .send({ note: 'Premier appel', effectuee: true })
      .expect(201);

    const apres = await db.prospect.findUniqueOrThrow({ where: { id: prospect.id } });
    expect(apres.statut_pipeline).toBe('a_contacter');
  });

  /**
   * Une relance « due » est programmée, pas encore faite, et sa date est
   * passée. C'est ce triplet qui fait l'agenda — pas un simple drapeau.
   */
  it('compte les relances dues, et les retire une fois faites', async () => {
    const { id } = await commercialDemo();
    const prospect = await prospectJetable(id);
    const commercial = await connecte(COMMERCIAL);

    const avant = (await commercial.get('/crm/indicateurs').expect(200)).body.data
      .relances_dues as number;

    const relance = await commercial
      .post(`/crm/prospects/${prospect.id}/relances`)
      .send({ note: 'Rappeler', prevue_le: new Date(Date.now() - 86_400_000).toISOString() })
      .expect(201);

    const pendant = (await commercial.get('/crm/indicateurs').expect(200)).body.data
      .relances_dues as number;
    expect(pendant).toBe(avant + 1);

    await commercial.patch(`/crm/relances/${relance.body.data.id}/effectuee`).expect(204);

    const apres = (await commercial.get('/crm/indicateurs').expect(200)).body.data
      .relances_dues as number;
    expect(apres).toBe(avant);

    // Deux fois, non : la seconde ne doit rien changer.
    await commercial.patch(`/crm/relances/${relance.body.data.id}/effectuee`).expect(409);
  });

  /** Une relance programmée dans le futur n'est pas encore due. */
  it('ne compte pas une relance programmée plus tard', async () => {
    const { id } = await commercialDemo();
    const prospect = await prospectJetable(id);
    const commercial = await connecte(COMMERCIAL);

    const avant = (await commercial.get('/crm/indicateurs').expect(200)).body.data
      .relances_dues as number;

    await commercial
      .post(`/crm/prospects/${prospect.id}/relances`)
      .send({ prevue_le: new Date(Date.now() + 7 * 86_400_000).toISOString() })
      .expect(201);

    const apres = (await commercial.get('/crm/indicateurs').expect(200)).body.data
      .relances_dues as number;
    expect(apres).toBe(avant);
  });

  // ---------------------------------------------------------------------------
  //  Indicateurs
  // ---------------------------------------------------------------------------

  /**
   * `nouveaux` EST LE SEUL SIGNAL QU'UNE DEMANDE EST ARRIVÉE (B-46). Le
   * formulaire public dépose un prospect en « nouveau » et aucun courriel ne
   * prévient personne ; c'est ce compteur qui allume la pastille du menu
   * « CRM Clients ». S'il cessait de bouger, une demande pourrait dormir des
   * jours sans que rien ne le montre — et rien ne casserait pour autant.
   */
  it('compte les prospects jamais ouverts, et les décompte dès qu’ils avancent', async () => {
    const { id } = await commercialDemo();
    const commercial = await connecte(COMMERCIAL);

    const avant = (await commercial.get('/crm/indicateurs').expect(200)).body.data
      .nouveaux as number;

    const prospect = await prospectJetable(id);

    const pendant = (await commercial.get('/crm/indicateurs').expect(200)).body.data
      .nouveaux as number;
    expect(pendant).toBe(avant + 1);

    await commercial
      .patch(`/crm/prospects/${prospect.id}/statut`)
      .send({ statut: 'a_contacter' })
      .expect(204);

    const apres = (await commercial.get('/crm/indicateurs').expect(200)).body.data
      .nouveaux as number;
    expect(apres).toBe(avant);
  });

  /**
   * UN TAUX DE 0 % AFFIRMERAIT UN ÉCHEC là où il n'y a encore aucune mesure.
   * `null` dit « pas de dossier clos », ce qui est la vérité.
   */
  it('ne rend pas de taux de transformation sans dossier clos', async () => {
    const jalal = await db.user.create({
      data: {
        email: `commercial.neuf.${Date.now()}@ecoles360.com`,
        name: 'Commercial Neuf',
        passwordHash: 'x'.repeat(60),
        role_id: (await db.role.findUniqueOrThrow({ where: { code: 'commercial' } })).id,
      },
    });

    await prospectJetable(jalal.id);

    const admin = await connecte(ADMIN);
    const commerciaux = (await admin.get('/admin/commerciaux').expect(200)).body.data as {
      id: string;
      prospects: number;
      transformes: number;
    }[];

    const ligne = commerciaux.find((c) => c.id === jalal.id.toString());
    expect(ligne?.prospects).toBe(1);
    expect(ligne?.transformes).toBe(0);
  });

  /**
   * LES TROIS COLONNES DE CHIFFRE D'AFFAIRES de l'écran `isAdminCommerciaux`,
   * et la première restait vide pour une raison de fond : elle facture les
   * vues de la page profil (RG12), que rien ne comptait avant le 12 octobre
   * 2026. Affichée à zéro, elle se lisait comme un commercial qui ne vend pas
   * — pas comme une fonctionnalité absente.
   *
   * SUR LE HORS TAXE DES FACTURES ÉMISES. C'est la seule base qui rende la
   * colonne vérifiable : la commission naît à l'émission et se calcule sur ce
   * même hors taxe, de sorte que `commission ≈ taux × CA`.
   */
  it('ventile le chiffre d’affaires par origine, et dit quel taux s’applique', async () => {
    const admin = await connecte(ADMIN);

    const commercial = await db.user.create({
      data: {
        email: `commercial.ca.${Date.now()}@ecoles360.com`,
        name: 'Commercial CA',
        passwordHash: 'x'.repeat(60),
        role_id: (await db.role.findUniqueOrThrow({ where: { code: 'commercial' } })).id,
      },
    });

    const ville = await db.ville.findFirstOrThrow();
    const etablissement = await db.etablissement.create({
      data: {
        nom: `École CA ${Date.now()}`,
        slug: `ecole-ca-${Date.now()}`,
        ville_id: ville.id,
        type: 'primaire',
      },
    });

    const prospect = await db.prospect.create({
      data: {
        etablissement_nom: 'Apport CA',
        contact_nom: 'Contact',
        telephone: '06 00 00 00 00',
        commercial_id: commercial.id,
        etablissement_id: etablissement.id,
      },
    });

    const abonnement = await db.abonnement.create({
      data: {
        etablissement_id: etablissement.id,
        formule: 'mensuel',
        tarif_mad: 2000,
        debut: new Date(),
        echeance: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      },
    });

    const vues = await db.paiementVue.create({
      data: {
        etablissement_id: etablissement.id,
        prix_unitaire_mad: 10,
        plafond_mensuel: 100,
        periode: '2099-01',
        compteur_mois_courant: 30,
      },
    });

    const suffixe = `${Date.now()}`.slice(-9);
    const factureAbonnement = await db.facture.create({
      data: {
        etablissement_id: etablissement.id,
        numero: `TA${suffixe}`,
        objet: 'Abonnement de test',
        abonnement_id: abonnement.id,
        montant_ht: 2000,
        tva: 400,
        total_ttc: 2400,
      },
    });

    const factureVues = await db.facture.create({
      data: {
        etablissement_id: etablissement.id,
        numero: `TV${suffixe}`,
        objet: 'Vues de test',
        paiement_vue_id: vues.id,
        montant_ht: 300,
        tva: 60,
        total_ttc: 360,
      },
    });

    const lecture = (await admin.get('/admin/commerciaux').expect(200)).body.data as {
      id: string;
      commission_pct: number | null;
      commission_pct_effectif: number;
      ca_recherche_ht: string;
      ca_abonnements_ht: string;
      ca_autres_ht: string;
      ca_total_ht: string;
    }[];

    const ligne = lecture.find((c) => c.id === commercial.id.toString());

    expect(Number(ligne?.ca_abonnements_ht)).toBe(2000);
    expect(Number(ligne?.ca_recherche_ht)).toBe(300);
    expect(Number(ligne?.ca_total_ht)).toBe(2300);
    // Aucun sponsoring : la somme des deux colonnes épuise le total, et
    // l'écran n'a pas d'écart à expliquer.
    expect(Number(ligne?.ca_autres_ht)).toBe(0);

    /**
     * SANS TAUX PROPRE, LE COMPTE SUIT LE PARAMÈTRE GLOBAL — et l'écran doit
     * pouvoir le dire. `commission_pct` nul et `commission_pct_effectif` à la
     * valeur globale : recopier le global dans la colonne propre aurait fait
     * croire à un taux négocié.
     */
    const global = Number(
      (await db.parametreFacturation.findUniqueOrThrow({ where: { cle: 'commission_pct' } }))
        .valeur,
    );

    expect(ligne?.commission_pct).toBeNull();
    expect(ligne?.commission_pct_effectif).toBe(global);

    await db.user.update({ where: { id: commercial.id }, data: { commission_pct: 11 } });

    const relu = (await admin.get('/admin/commerciaux').expect(200)).body.data as {
      id: string;
      commission_pct: number | null;
      commission_pct_effectif: number;
    }[];

    const apres = relu.find((c) => c.id === commercial.id.toString());
    expect(apres?.commission_pct).toBe(11);
    expect(apres?.commission_pct_effectif).toBe(11);

    await db.facture.deleteMany({ where: { id: { in: [factureAbonnement.id, factureVues.id] } } });
    await db.paiementVue.delete({ where: { id: vues.id } });
    await db.abonnement.delete({ where: { id: abonnement.id } });
    await db.prospect.delete({ where: { id: prospect.id } });
    await db.etablissement.delete({ where: { id: etablissement.id } });
    await db.user.delete({ where: { id: commercial.id } });
  });

  // ---------------------------------------------------------------------------
  //  Assignation — réservée à la Direction (RG18)
  // ---------------------------------------------------------------------------

  /**
   * Laisser un vendeur s'attribuer un prospect reviendrait à le laisser
   * s'attribuer la commission qui en découlera.
   */
  it('seule l’administration confie un prospect', async () => {
    const prospect = await prospectJetable(null);
    const { id } = await commercialDemo();

    const commercial = await connecte(COMMERCIAL);
    await commercial
      .patch(`/admin/crm/prospects/${prospect.id}/commercial`)
      .send({ commercial_id: Number(id) })
      .expect(403);

    const admin = await connecte(ADMIN);
    await admin
      .patch(`/admin/crm/prospects/${prospect.id}/commercial`)
      .send({ commercial_id: Number(id) })
      .expect(204);

    const apres = await db.prospect.findUniqueOrThrow({ where: { id: prospect.id } });
    expect(apres.commercial_id).toBe(id);

    // `null` rend le dossier au pot commun — un départ, par exemple.
    await admin
      .patch(`/admin/crm/prospects/${prospect.id}/commercial`)
      .send({ commercial_id: null })
      .expect(204);

    const rendu = await db.prospect.findUniqueOrThrow({ where: { id: prospect.id } });
    expect(rendu.commercial_id).toBeNull();
  });

  it('refuse d’assigner un compte qui n’est pas commercial', async () => {
    const prospect = await prospectJetable(null);
    const admin = await connecte(ADMIN);

    const ecole = await db.user.findUniqueOrThrow({ where: { email: 'contact@almassira.ma' } });

    await admin
      .patch(`/admin/crm/prospects/${prospect.id}/commercial`)
      .send({ commercial_id: Number(ecole.id) })
      .expect(422);
  });

  describe('inscriptions incomplètes', () => {
    const DEBUT = {
      contact_nom: 'Mme Salma Idrissi',
      telephone: '0661234567',
      consentement: true,
    };

    /**
     * CELLES DE LA DERNIÈRE HEURE SONT ÉCARTÉES. Une inscription se termine le
     * plus souvent dans la minute : appeler quelqu'un qui remplit encore le
     * second écran est le meilleur moyen de lui faire abandonner.
     */
    it('n’expose au commercial que les abandons de plus d’une heure', async () => {
      const recente = await db.prospect.create({
        data: { ...DEBUT, source: 'formulaire', statut_pipeline: 'nouveau' },
      });
      const ancienne = await db.prospect.create({
        data: {
          ...DEBUT,
          contact_nom: 'M. Hamid Berrada',
          telephone: '0662998877',
          source: 'formulaire',
          statut_pipeline: 'nouveau',
          cree_le: new Date(Date.now() - 3 * 3600 * 1000),
        },
      });

      const commercial = await connecte('younes.c@ecoles360.com');
      const reponse = await commercial.get('/crm/inscriptions-incompletes').expect(200);
      const ids = reponse.body.data.map((ligne: { id: string }) => ligne.id);

      expect(ids).toContain(ancienne.id.toString());
      expect(ids).not.toContain(recente.id.toString());

      await nettoyer(recente.id);
      await nettoyer(ancienne.id);
    });

    /**
     * LE PREMIER QUI LA PREND LA GARDE. Sans cette règle, deux commerciaux
     * appelaient la même personne, qui entendait deux fois le même discours
     * en dix minutes.
     */
    it('disparaît de la liste des autres dès qu’un commercial la prend', async () => {
      const abandon = await db.prospect.create({
        data: {
          ...DEBUT,
          source: 'formulaire',
          statut_pipeline: 'nouveau',
          cree_le: new Date(Date.now() - 3 * 3600 * 1000),
        },
      });

      const younes = await connecte('younes.c@ecoles360.com');
      const karim = await connecte('karim.o@ecoles360.com');

      // Libre : les deux la voient.
      for (const compte of [younes, karim]) {
        const avant = await compte.get('/crm/inscriptions-incompletes').expect(200);
        expect(avant.body.data.map((l: { id: string }) => l.id)).toContain(abandon.id.toString());
      }

      await younes.post(`/crm/inscriptions-incompletes/${abandon.id}/prendre`).expect(204);

      const chezYounes = await younes.get('/crm/inscriptions-incompletes').expect(200);
      const chezKarim = await karim.get('/crm/inscriptions-incompletes').expect(200);

      expect(chezYounes.body.data.map((l: { id: string }) => l.id)).toContain(
        abandon.id.toString(),
      );
      expect(chezKarim.body.data.map((l: { id: string }) => l.id)).not.toContain(
        abandon.id.toString(),
      );

      // Le second à cliquer l'apprend, il ne vole pas le dossier du premier.
      await karim.post(`/crm/inscriptions-incompletes/${abandon.id}/prendre`).expect(409);

      await nettoyer(abandon.id);
    });

    async function nettoyer(id: bigint) {
      await db.journalAudit.deleteMany({ where: { cible_type: 'prospect', cible_id: id } });
      await db.prospect.deleteMany({ where: { id } });
    }
  });
});

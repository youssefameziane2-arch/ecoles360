/**
 * La présentation de soutenance : son contenu.
 *
 * Le moteur (construire.mjs) ne connaît que des formes et du texte. Ce fichier
 * porte les décisions de mise en page et l'intégralité du propos — une
 * diapositive s'y lit comme un paragraphe, et se corrige sans toucher au
 * moteur.
 *
 * LA PALETTE EST CELLE DU PRODUIT, pas une palette de circonstance : les
 * couleurs projetées sont exactement celles du système de design présenté au
 * chapitre « Conception », et celles des captures. Choisir autre chose aurait
 * fait voir deux produits différents sur la même diapositive.
 *
 * Usage : node docs/soutenance/diapositives.mjs
 *         node docs/soutenance/diapositives.mjs --sans-animations
 */
import path from 'node:path';
import { Presentation, LARGEUR, HAUTEUR } from './construire.mjs';

// ---------------------------------------------------------------------------
//  Palette, typographie, grille
// ---------------------------------------------------------------------------

const C = {
  navy: '1D3557',
  navyFonce: '15233A',
  navyMoyen: '2A4A73',
  navyClair: '3D6290',
  navyTeinte: 'E7EDF5',
  rouge: 'E63946',
  rougeFonce: 'A61B29',
  rougeTeinte: 'FDE8EA',
  vert: '2E9E5B',
  vertFonce: '1F7A45',
  vertTeinte: 'E6F4EC',
  ambre: 'E9A23B',
  ambreFonce: '8A5712',
  ambreTeinte: 'FCF1DE',
  encre: '1A1A1A',
  corps: '3A424E',
  gris: '5A6472',
  faible: '9AA3AF',
  filet: 'E1E5EA',
  fond: 'F5F6F8',
  blanc: 'FFFFFF',
};

const T = {
  oeil: 16,
  titre: 40,
  sousTitre: 21,
  corps: 20,
  petit: 17,
  mini: 15,
  kpi: 60,
};

const MARGE = 90;
const UTILE = LARGEUR - 2 * MARGE;
const HAUT = 196;
const BAS = 742;

const racine = import.meta.dirname;
const FIG = (nom) => path.join(racine, 'figures', `${nom}.png`);
const RAP = (nom) => path.join(racine, '..', 'rapport-pfa', 'figures', `${nom}.png`);

const presentation = new Presentation({
  titre: 'Soutenance · ecoles360.com',
  auteur: 'Youssef AMEZIANE',
});

let section = '';

// ---------------------------------------------------------------------------
//  Motifs de mise en page
// ---------------------------------------------------------------------------

/** Diapositive ordinaire : bandeau de titre, filet, pied de page. */
function page({ oeil, titre, sous, fond = C.blanc }) {
  const d = presentation.diapositive({ fond, nom: titre });

  d.texte({
    x: MARGE, y: 58, l: UTILE, h: 24,
    lignes: oeil ?? section,
    taille: T.oeil, gras: true, couleur: C.rouge, espacement: 2.4, majuscules: true,
    anime: false,
  });

  d.texte({
    x: MARGE, y: 88, l: UTILE, h: 54,
    lignes: titre,
    taille: T.titre, gras: true, couleur: C.navy, interligne: 1.05,
    anime: false,
  });

  let bas = 150;

  if (sous) {
    d.texte({
      x: MARGE, y: 148, l: UTILE, h: 56,
      lignes: sous,
      taille: T.sousTitre, couleur: C.gris, interligne: 1.3,
      anime: false,
    });
    bas = 190;
  }

  d.forme({ x: MARGE, y: bas + 14, l: 96, h: 4, fond: C.rouge, anime: false });

  pied(d);
  d.depart = bas + 46;
  return d;
}

/** Pied de page : le nom du produit, la partie en cours, le numéro. */
function pied(d) {
  const numero = presentation.diapositives.length;

  d.texte({
    x: MARGE, y: BAS + 18, l: 600, h: 20,
    lignes: `ecoles360.com${section ? `  ·  ${section}` : ''}`,
    taille: 13, couleur: C.faible, anime: false,
  });

  d.texte({
    x: LARGEUR - MARGE - 120, y: BAS + 18, l: 120, h: 20,
    lignes: String(numero),
    taille: 13, couleur: C.faible, aligne: 'r', anime: false,
  });
}

/** Intercalaire de partie : pleine page sombre, numéro géant, sommaire. */
function separateur({ numero, titre, points }) {
  section = `${numero} · ${titre}`;
  const d = presentation.diapositive({
    fond: { de: C.navy, vers: C.navyFonce, angle: 2700000 },
    nom: titre,
    transition: 'push',
  });

  d.forme({ x: 0, y: 0, l: 10, h: HAUTEUR, fond: C.rouge, anime: false });

  d.texte({
    x: MARGE + 20, y: 190, l: 400, h: 190,
    lignes: numero,
    taille: 150, gras: true, couleur: C.rouge, interligne: 1,
  });

  d.texte({
    x: MARGE + 20, y: 372, l: 820, h: 90,
    lignes: titre,
    taille: 52, gras: true, couleur: C.blanc, interligne: 1.1,
  });

  d.forme({ x: MARGE + 20, y: 486, l: 120, h: 4, fond: C.rouge });

  d.texte({
    x: MARGE + 20, y: 520, l: 820, h: 180,
    lignes: points.map((p) => ({ texte: p, puce: true, couleurPuce: C.rouge, avant: 8 })),
    taille: T.corps, couleur: 'C9D8EA', interligne: 1.35,
  });

  return d;
}

/** Carte de contenu : un titre, un texte, une couleur d'accent. */
function carte(d, { x, y, l, h, titre, texte, accent = C.navy, fond = C.blanc, trait = C.filet, tailleTitre = 22 }) {
  d.forme({ x, y, l, h, geom: 'roundRect', rayon: 14, fond, trait: { couleur: trait, epaisseur: 1.2 } });
  d.forme({ x, y, l: 5, h, geom: 'rect', fond: accent });

  if (titre) {
    d.texte({
      x: x + 26, y: y + 20, l: l - 48, h: 30,
      lignes: titre, taille: tailleTitre, gras: true, couleur: C.navy, interligne: 1.15,
    });
  }

  if (texte) {
    d.texte({
      x: x + 26, y: y + (titre ? 58 : 22), l: l - 48, h: h - (titre ? 76 : 40),
      lignes: texte, taille: T.petit, couleur: C.corps, interligne: 1.4,
    });
  }
}

/** Grand chiffre et son libellé. */
function kpi(d, { x, y, l, valeur, libelle, couleur = C.navy, taille = T.kpi }) {
  d.forme({ x, y, l: 4, h: 96, fond: C.rouge });
  d.texte({
    x: x + 20, y, l: l - 20, h: 66,
    lignes: valeur, taille, gras: true, couleur, interligne: 1,
  });
  d.texte({
    x: x + 20, y: y + taille * 1.1 + 6, l: l - 20, h: 54,
    lignes: libelle, taille: T.mini, couleur: C.gris, interligne: 1.3,
  });
}

/** Une image centrée sous le bandeau, mise à l'échelle sur la place restante. */
function visuel(d, fichier, { ratio, haut = d.depart, bas = BAS, large = UTILE, cadre = false } = {}) {
  const dispo = bas - haut;
  let l = large;
  let h = l / ratio;

  if (h > dispo) {
    h = dispo;
    l = h * ratio;
  }

  d.image({
    x: (LARGEUR - l) / 2,
    y: haut + (dispo - h) / 2,
    l, h,
    fichier,
    trait: cadre ? { couleur: C.filet, epaisseur: 1 } : undefined,
  });
}

/** Un tableau simple : en-tête teintée, lignes alternées, filets. */
function tableau(d, { x, y, l, colonnes, lignes, hauteurLigne = 44, tailleTexte = T.mini }) {
  const total = colonnes.reduce((s, c) => s + c.part, 0);
  const largeurs = colonnes.map((c) => (c.part / total) * l);

  d.forme({ x, y, l, h: 40, geom: 'rect', fond: C.navy });
  let cx = x;
  colonnes.forEach((c, i) => {
    d.texte({
      x: cx + 16, y: y + 11, l: largeurs[i] - 24, h: 22,
      lignes: c.titre, taille: 14, gras: true, couleur: C.blanc,
      espacement: 1.2, majuscules: true, anime: false,
    });
    cx += largeurs[i];
  });

  lignes.forEach((ligne, r) => {
    const ly = y + 40 + r * hauteurLigne;
    d.forme({
      x, y: ly, l, h: hauteurLigne, geom: 'rect',
      fond: r % 2 ? C.fond : C.blanc,
      trait: { couleur: C.filet, epaisseur: 0.8 },
      anime: r === 0,
    });

    let dx = x;
    ligne.forEach((cellule, i) => {
      const contenu = typeof cellule === 'string' ? { texte: cellule } : cellule;
      d.texte({
        x: dx + 16, y: ly + (hauteurLigne - tailleTexte * 1.4) / 2,
        l: largeurs[i] - 24, h: hauteurLigne - 8,
        lignes: contenu.texte,
        taille: contenu.taille ?? tailleTexte,
        gras: contenu.gras ?? i === 0,
        couleur: contenu.couleur ?? (i === 0 ? C.navy : C.corps),
        interligne: 1.2,
        anime: false,
      });
      dx += largeurs[i];
    });
  });
}

/** Liste à puces, en colonne. */
function puces(d, { x, y, l, h, items, taille = T.corps, couleur = C.corps, interligne = 1.4, avant = 12 }) {
  d.texte({
    x, y, l, h,
    lignes: items.map((item) => ({
      texte: typeof item === 'string' ? item : item.texte,
      puce: true,
      couleurPuce: typeof item === 'string' ? C.rouge : item.couleurPuce ?? C.rouge,
      avant,
    })),
    taille, couleur, interligne,
  });
}

/** Bandeau de citation ou de règle, en bas de diapositive. */
function encadre(d, { y, texte, accent = C.navy, fond = C.navyTeinte, hauteur = 92 }) {
  d.forme({
    x: MARGE, y, l: UTILE, h: hauteur, geom: 'roundRect', rayon: 12,
    fond, trait: { couleur: accent, epaisseur: 1.2 },
  });
  d.texte({
    x: MARGE + 28, y: y + 20, l: UTILE - 56, h: hauteur - 36,
    lignes: texte, taille: T.petit, couleur: accent, interligne: 1.4,
  });
}

// ===========================================================================
//  OUVERTURE
// ===========================================================================

{
  const d = presentation.diapositive({ fond: C.blanc, nom: 'Page de titre', transition: 'fade' });

  d.image({ x: MARGE, y: 42, l: UTILE, h: UTILE * (472 / 3180), fichier: RAP('bandeau-ensaf'), anime: false });
  d.forme({ x: MARGE, y: 42 + UTILE * (472 / 3180) + 8, l: UTILE, h: 2, fond: C.navy, anime: false });

  d.texte({
    x: MARGE, y: 176, l: UTILE, h: 30,
    lignes: 'Soutenance de stage d’application · 2ᵉ année · Filière GSCSI',
    taille: T.oeil, gras: true, couleur: C.rouge, espacement: 2.2, aligne: 'ctr', majuscules: true,
  });

  d.texte({
    x: MARGE, y: 224, l: UTILE, h: 150,
    lignes: [
      { texte: 'Conception et développement d’un annuaire digital', avant: 0 },
      { texte: 'des établissements scolaires privés', avant: 6 },
    ],
    taille: 46, gras: true, couleur: C.navy, aligne: 'ctr', interligne: 1.12,
  });

  d.texte({
    x: MARGE, y: 352, l: UTILE, h: 40,
    lignes: 'ecoles360.com',
    taille: 28, italique: true, couleur: C.rouge, aligne: 'ctr',
  });

  d.forme({ x: LARGEUR / 2 - 60, y: 404, l: 120, h: 3, fond: C.filet });

  d.texte({
    x: MARGE, y: 428, l: UTILE, h: 30,
    lignes: 'Stage réalisé au sein de la société J2HB, à Fès · du 15 juin au 15 septembre',
    taille: T.corps, couleur: C.gris, aligne: 'ctr',
  });

  d.image({ x: LARGEUR / 2 - 260, y: 476, l: 220, h: 103, fichier: RAP('logo-ecoles360') });
  d.image({ x: LARGEUR / 2 + 40, y: 476, l: 220, h: 99, fichier: RAP('logo-j2hb') });

  const colonne = (x, titre, lignes, accent) => {
    d.forme({ x, y: 612, l: 380, h: 112, geom: 'roundRect', rayon: 12, fond: C.fond });
    d.forme({ x, y: 612, l: 380, h: 4, geom: 'rect', fond: accent });
    d.texte({
      x: x + 24, y: 630, l: 332, h: 20,
      lignes: titre, taille: 13, gras: true, couleur: C.rouge, espacement: 1.6, majuscules: true,
    });
    d.texte({
      x: x + 24, y: 656, l: 332, h: 62,
      lignes, taille: T.petit, couleur: C.navy, interligne: 1.35,
    });
  };

  colonne(MARGE, 'Réalisé par', [{ texte: 'M. Youssef AMEZIANE', gras: true }, 'Élève ingénieur — GSCSI'], C.rouge);
  colonne(MARGE + 440, 'Encadrement', [
    { texte: 'M. Mohammed MOUTAIB', gras: true, taille: 15 },
    { texte: 'Encadrant ENSAF', taille: 13, couleur: C.gris },
    { texte: 'M. Jalal EL AMRANI', gras: true, taille: 15 },
    { texte: 'Encadrant société, J2HB', taille: 13, couleur: C.gris },
  ], C.navy);
  colonne(MARGE + 880, 'Membre du jury', [{ texte: 'M. Zakariae ELOUAZZANI', gras: true }], C.navyClair);
}

{
  const d = page({
    oeil: 'Déroulement',
    titre: 'Plan de la présentation',
    sous: 'Cinq parties, qui suivent l’ordre dans lequel les questions se sont posées pendant le stage.',
  });

  const parties = [
    ['01', 'Contexte et organisme', 'La société d’accueil, le modèle qu’elle exploite déjà, le marché visé et la mission confiée.'],
    ['02', 'Analyse des besoins', 'La problématique, les cinq acteurs, les besoins fonctionnels et les vingt-sept règles de gestion.'],
    ['03', 'Conception', 'Étude de l’existant, Merise, UML, maquettes, identité de marque, système de design, architecture et sécurité.'],
    ['04', 'Développement et interfaces', 'Le site public, les trois espaces connectés, et le module de gestion de la relation client.'],
    ['05', 'Tests, déploiement et bilan', 'La campagne de vérification, la mise en production, l’état d’avancement et les perspectives.'],
  ];

  parties.forEach(([numero, titre, texte], i) => {
    const y = d.depart + i * 100;
    d.forme({ x: MARGE, y, l: 76, h: 76, geom: 'roundRect', rayon: 14, fond: i === 0 ? C.rouge : C.navy });
    d.texte({
      x: MARGE, y: y + 20, l: 76, h: 40,
      lignes: numero, taille: 30, gras: true, couleur: C.blanc, aligne: 'ctr', anime: false,
    });
    d.texte({
      x: MARGE + 104, y: y + 6, l: UTILE - 104, h: 32,
      lignes: titre, taille: 26, gras: true, couleur: C.navy, anime: false,
    });
    d.texte({
      x: MARGE + 104, y: y + 42, l: UTILE - 104, h: 46,
      lignes: texte, taille: T.petit, couleur: C.gris, interligne: 1.35, anime: false,
    });
  });
}

{
  const d = page({
    oeil: 'En une diapositive',
    titre: 'Le projet, en un coup d’œil',
    sous: 'Un annuaire public et gratuit pour les familles, dont la visibilité est vendue aux établissements référencés.',
  });

  const chiffres = [
    ['45', 'écrans d’interface', C.navy],
    ['135', 'routes exposées', C.navy],
    ['33', 'entités de données', C.navy],
    ['27', 'règles de gestion', C.rouge],
    ['451', 'tests passants', C.vert],
  ];

  chiffres.forEach(([valeur, libelle, couleur], i) => {
    kpi(d, { x: MARGE + i * 254, y: d.depart, l: 236, valeur, libelle, couleur, taille: 54 });
  });

  const blocs = [
    ['Pour les familles', 'Chercher par type et par ville, comparer des fiches normalisées, consulter des avis modérés, puis appeler l’école ou lui écrire. Sans compte et sans frais.'],
    ['Pour les établissements', 'Un espace pour tenir sa fiche à jour, suivre son audience, répondre aux avis et recevoir les demandes de contact. Toute modification passe par une proposition.'],
    ['Pour l’exploitant', 'Un back-office qui publie, modère, facture, encaisse, suit la prospection commerciale et conserve la trace de chaque décision.'],
  ];

  blocs.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + i * 428, y: d.depart + 164, l: 404, h: 186,
      titre, texte, accent: [C.rouge, C.navy, C.navyClair][i],
    });
  });

  encadre(d, {
    y: d.depart + 376,
    texte: [
      { texte: 'La difficulté du sujet n’est pas technique, elle est d’équilibre. ', gras: true },
      { texte: 'Le parcours public doit rester immédiat, alors que son alimentation repose sur quatre rôles aux responsabilités distinctes et sur une vingtaine de règles opposables, de la qualification d’un prospect jusqu’à la publication contrôlée d’une fiche.' },
    ],
    hauteur: 96,
  });
}

// ===========================================================================
//  01 · CONTEXTE ET ORGANISME
// ===========================================================================

separateur({
  numero: '01',
  titre: 'Contexte et organisme d’accueil',
  points: [
    'La société J2HB et ses produits numériques',
    'L’annuaire des auto-écoles : un modèle déjà éprouvé',
    'Le marché de l’enseignement privé au Maroc',
    'La mission confiée et son déroulement',
  ],
});

{
  const d = page({
    titre: 'J2HB, la société d’accueil',
    sous: 'Une entreprise fédussoise de la sécurité routière, qui édite ses propres logiciels depuis plusieurs années.',
  });

  const faits = [
    ['2003', 'année de création', 'La société s’est d’abord construite sur la fourniture des écoles de conduite.'],
    ['Équipements', 'le métier d’origine', 'Production, importation et distribution des fournitures et équipements destinés aux auto-écoles.'],
    ['Logiciels', 'le métier d’aujourd’hui', 'Services électroniques, applications de formation et plateformes web autour de la sécurité routière.'],
  ];

  faits.forEach(([titre, sous, texte], i) => {
    const x = MARGE + i * 428;
    d.forme({ x, y: d.depart, l: 404, h: 212, geom: 'roundRect', rayon: 14, fond: C.fond });
    d.texte({ x: x + 26, y: d.depart + 24, l: 352, h: 44, lignes: titre, taille: 32, gras: true, couleur: C.navy });
    d.texte({ x: x + 26, y: d.depart + 70, l: 352, h: 22, lignes: sous, taille: 13, gras: true, couleur: C.rouge, espacement: 1.4, majuscules: true });
    d.texte({ x: x + 26, y: d.depart + 104, l: 352, h: 94, lignes: texte, taille: T.petit, couleur: C.corps, interligne: 1.4 });
  });

  carte(d, {
    x: MARGE, y: d.depart + 240, l: UTILE, h: 150,
    titre: 'Pourquoi cette société pour ce sujet',
    texte: 'J2HB n’a pas demandé un prototype d’école : elle a confié la réalisation complète d’une plateforme destinée à être exploitée, avec de vrais clients payants et de vraies familles. Le cadre du stage était donc celui d’un produit, avec ses arbitrages, ses contraintes légales et sa recette — et non celui d’un exercice.',
    accent: C.rouge,
  });
}

{
  const d = page({
    titre: 'Les produits numériques de l’entreprise',
    sous: 'Le projet ne part pas d’une page blanche : il prolonge une gamme déjà en service.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Produit', part: 24 },
      { titre: 'À qui il s’adresse', part: 26 },
      { titre: 'Ce qu’il apporte', part: 50 },
    ],
    lignes: [
      ['Logiciel de gestion', 'Aux auto-écoles', 'Inscriptions, planning des leçons, suivi des candidats et comptabilité de l’établissement.'],
      ['Application de code', 'Aux candidats', 'Préparation à l’examen du code de la route, séries d’entraînement et statistiques de progression.'],
      ['Annuaire autoecoles.ma', 'Au grand public', 'Recherche d’une auto-école par ville, avis des candidats et prise de contact directe. Gratuit pour le public, payant pour les écoles référencées.'],
      ['Services électroniques', 'Aux professionnels', 'Documents administratifs, signalétique et équipement des véhicules d’enseignement.'],
    ],
    hauteurLigne: 68,
    tailleTexte: T.petit,
  });

  encadre(d, {
    y: d.depart + 324,
    texte: [
      { texte: 'L’annuaire des auto-écoles est le point de départ du projet. ', gras: true },
      { texte: 'Il a prouvé, sur un autre secteur, qu’un annuaire public gratuit capte une audience de particuliers en recherche, et qu’une offre de visibilité se vend ensuite aux professionnels qui y figurent. Le sujet du stage consiste à transposer ce modèle vers l’enseignement privé.' },
    ],
    hauteur: 110,
  });
}

{
  const d = page({
    titre: 'Transposer un modèle, ce n’est pas le copier',
    sous: 'Les objets métier de l’enseignement privé sont sensiblement plus riches que ceux d’une auto-école.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Notion', part: 20 },
      { titre: 'autoecoles.ma', part: 30 },
      { titre: 'ecoles360.com', part: 50 },
    ],
    lignes: [
      ['Entité référencée', 'Une auto-école, un métier unique', 'Un établissement qui peut couvrir sept types, de la crèche au centre de formation, et plusieurs cycles à la fois'],
      ['Recherche', 'Par ville', 'Par ville, quartier, type, filière, langues, activités et budget annuel'],
      ['Contact', 'Appel téléphonique', 'Appel, messagerie instantanée et formulaire soumis à consentement'],
      ['Avis', 'Avis de candidats', 'Avis modérés avant publication, droit de réponse de l’établissement, note recalculée à la décision'],
      ['Revenus', 'Visibilité payante', 'Abonnement, paiement à la vue, mise en avant sponsorisée et commissions des commerciaux'],
    ],
    hauteurLigne: 62,
    tailleTexte: T.petit,
  });

  encadre(d, {
    y: d.depart + 368,
    texte: 'Chaque ligne de ce tableau est devenue une décision de modélisation : c’est elle qui explique pourquoi le modèle compte 33 entités là où un annuaire d’auto-écoles en demande beaucoup moins.',
    hauteur: 72,
    accent: C.gris,
    fond: C.fond,
  });
}

{
  const d = page({
    titre: 'Un marché massif, et peu lisible pour les familles',
    sous: 'Les chiffres qui suivent viennent du dossier d’analyse concurrentielle remis au client en première phase.',
  });
  visuel(d, FIG('marche'), { ratio: 1240 / 587, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Ce que les familles ne trouvent nulle part',
    sous: 'Quatre manques, relevés sur les sources que les parents utilisent aujourd’hui.',
  });

  const manques = [
    ['Aucun référentiel homogène', 'Chaque école présente ce qu’elle veut, comme elle veut. Deux fiches ne se comparent pas : ni les frais, ni les cycles, ni les langues ne sont décrits de la même façon.'],
    ['Aucun avis rattaché et modéré', 'Les retours d’expérience circulent dans des groupes de parents, sans lien avec une fiche identifiée, et les notes affichées par les annuaires valent 5 sur 5 pour trois avis.'],
    ['Aucun parcours continu', 'La crèche, l’école, le lycée et le supérieur privé se cherchent sur des sources différentes, alors que c’est le même enfant et la même famille.'],
    ['Aucun canal structuré', 'Une école qui veut se faire connaître n’a que la publicité ou le bouche-à-oreille : rien qui la mette devant des familles déjà en recherche.'],
  ];

  manques.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + (i % 2) * 650, y: d.depart + Math.floor(i / 2) * 212,
      l: 610, h: 188,
      titre, texte,
      accent: [C.rouge, C.navy, C.navyClair, C.navyMoyen][i],
    });
  });

  encadre(d, {
    y: d.depart + 436,
    texte: [
      { texte: 'Le besoin n’est pas de trouver une école. ', gras: true },
      { texte: 'Les annuaires en listent des centaines par ville. Le besoin, c’est de connaître le coût réel et de pouvoir comparer la qualité sans dépendre de son réseau personnel.' },
    ],
    hauteur: 76,
    accent: C.rougeFonce,
    fond: C.rougeTeinte,
  });
}

{
  const d = page({
    titre: 'La mission confiée',
    sous: 'Le périmètre couvre le cycle de vie complet de l’application, et non sa seule programmation.',
  });

  const volets = [
    ['Concevoir', 'Étudier l’existant, recueillir les besoins, modéliser les données et les comportements, maquetter les écrans, créer l’identité de marque et le système de design.'],
    ['Développer', 'Construire l’interface publique, les trois espaces connectés, l’interface de programmation et la base de données, de bout en bout.'],
    ['Vérifier', 'Produire une campagne de tests automatisés rejouée à chaque modification, et jouer la recette manuelle sur ce que les tests ne savent pas juger.'],
    ['Mettre en service', 'Conteneuriser l’application, préparer son installation sur un serveur privé virtuel, et réunir les éléments de la déclaration des données personnelles.'],
  ];

  volets.forEach(([titre, texte], i) => {
    const x = MARGE + i * 320;
    d.forme({ x, y: d.depart, l: 296, h: 278, geom: 'roundRect', rayon: 14, fond: C.blanc, trait: { couleur: C.filet, epaisseur: 1.2 } });
    d.forme({ x, y: d.depart, l: 296, h: 6, geom: 'rect', fond: [C.navy, C.navyMoyen, C.navyClair, C.rouge][i] });
    d.texte({ x: x + 24, y: d.depart + 30, l: 248, h: 36, lignes: `0${i + 1}`, taille: 15, gras: true, couleur: C.rouge, espacement: 1.6 });
    d.texte({ x: x + 24, y: d.depart + 58, l: 248, h: 34, lignes: titre, taille: 25, gras: true, couleur: C.navy });
    d.texte({ x: x + 24, y: d.depart + 102, l: 248, h: 160, lignes: texte, taille: T.mini, couleur: C.corps, interligne: 1.45 });
  });

  encadre(d, {
    y: d.depart + 306,
    texte: 'Une contrainte a tenu tout le stage : les règles de gestion viennent des livrables et du client. Inventer une règle manquante, c’est produire un défaut qui compile, qui passe les tests, et qui ne se découvre qu’à la recette. Les points ouverts ont donc été consignés, jamais devinés.',
    hauteur: 92,
  });
}

{
  const d = page({
    titre: 'Quatre phases en trois mois',
    sous: 'Les phases se recouvrent : plusieurs règles n’ont été arrêtées qu’à la vue d’un écran en fonctionnement.',
  });
  visuel(d, FIG('calendrier'), { ratio: 1240 / 433, haut: d.depart + 10 });
}

// ===========================================================================
//  02 · ANALYSE DES BESOINS
// ===========================================================================

separateur({
  numero: '02',
  titre: 'Problématique et analyse des besoins',
  points: [
    'La tension entre un parcours public immédiat et des processus internes nombreux',
    'Cinq acteurs, cinq périmètres distincts',
    'Douze besoins fonctionnels et sept besoins non fonctionnels',
    'Vingt-sept règles de gestion opposables',
  ],
});

{
  const d = presentation.diapositive({ fond: { de: C.navy, vers: C.navyFonce, angle: 2700000 }, nom: 'Problématique' });

  d.texte({
    x: MARGE, y: 96, l: UTILE, h: 30,
    lignes: 'Problématique',
    taille: T.oeil, gras: true, couleur: C.rouge, espacement: 2.4, majuscules: true,
  });

  d.texte({
    x: MARGE, y: 156, l: UTILE, h: 240,
    lignes: 'Comment concevoir une plateforme dont la face publique reste immédiate et gratuite, alors que sa face interne doit outiller des processus métier nombreux, séparer strictement les responsabilités de quatre rôles, et garder la trace de chaque décision ?',
    taille: 36, gras: true, couleur: C.blanc, interligne: 1.3,
  });

  const colonnes = [
    ['Ce que voit le public', 'Une famille compare, puis appelle. Pas de compte à créer, pas de frais, pas d’étape superflue. Si ce parcours s’alourdit, l’annuaire perd sa raison d’être.'],
    ['Ce qui l’alimente', 'Une chaîne commerciale, une facturation, une modération, une délégation de permissions et un journal d’audit. Rien de tout cela ne doit transparaître côté public.'],
  ];

  colonnes.forEach(([titre, texte], i) => {
    const x = MARGE + i * 650;
    d.forme({ x, y: 452, l: 610, h: 188, geom: 'roundRect', rayon: 14, fond: '1B2F4E' });
    d.forme({ x, y: 452, l: 5, h: 188, geom: 'rect', fond: i === 0 ? C.rouge : C.navyClair });
    d.texte({ x: x + 26, y: 476, l: 558, h: 30, lignes: titre, taille: 23, gras: true, couleur: C.blanc });
    d.texte({ x: x + 26, y: 516, l: 558, h: 110, lignes: texte, taille: T.petit, couleur: 'C9D8EA', interligne: 1.45 });
  });

  d.texte({
    x: MARGE, y: 668, l: UTILE, h: 44,
    lignes: 'Deux exigences opposées, portées par un seul produit.',
    taille: T.corps, italique: true, couleur: C.faible, aligne: 'ctr',
  });

  pied(d);
}

{
  const d = page({
    titre: 'Les objectifs du projet',
    sous: 'Six objectifs, qui se vérifient tous par un comportement observable.',
  });

  const objectifs = [
    ['Rendre les établissements comparables', 'Une fiche normalisée : type, cycles, filières, langues, activités, localisation au quartier et fourchette de budget annuel.'],
    ['Rendre le contact immédiat', 'Appel, messagerie instantanée ou formulaire, depuis la fiche, sans compte et sans frais pour la famille.'],
    ['Fonder la confiance sur la vérification', 'Un avis naît en attente de modération ; la note moyenne n’est recalculée qu’à la décision ; l’établissement dispose d’un droit de réponse.'],
    ['Protéger la fiche publique', 'L’établissement propose, l’administration publie. Aucune écriture directe sur une fiche visible du public.'],
    ['Outiller la chaîne commerciale', 'De la qualification d’un prospect à l’encaissement d’une facture et au calcul de la commission du conseiller.'],
    ['Rendre chaque décision traçable', 'Les actes d’administration sont journalisés, et le journal est en lecture seule.'],
  ];

  objectifs.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + (i % 3) * 428, y: d.depart + Math.floor(i / 3) * 216,
      l: 404, h: 196,
      titre, texte,
      accent: [C.rouge, C.navy, C.vert, C.navyMoyen, C.navyClair, C.ambre][i],
      tailleTitre: 20,
    });
  });
}

{
  const d = page({
    titre: 'Cinq acteurs, cinq périmètres',
    sous: 'Ce qu’un rôle ne peut pas faire compte autant que ce qu’il peut faire.',
  });
  visuel(d, FIG('acteurs'), { ratio: 1300 / 438, haut: d.depart + 10 });
}

{
  const d = page({
    titre: 'Diagramme de cas d’utilisation',
    sous: 'Ce que chaque acteur peut déclencher, et la frontière du système.',
  });
  visuel(d, FIG('cas-utilisation'), { ratio: 1340 / 845, haut: d.depart - 10, bas: BAS + 10 });
}

{
  const d = page({
    titre: 'Les besoins fonctionnels',
    sous: 'Douze besoins recensés, répartis sur les quatre espaces de la plateforme.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Espace', part: 22 },
      { titre: 'Besoins recensés', part: 78 },
    ],
    lignes: [
      ['Site public', 'Rechercher et filtrer les établissements · consulter une fiche complète · déposer une demande de contact · publier un avis · demander un référencement'],
      ['Espace établissement', 'Proposer une modification de fiche · répondre aux avis · suivre les demandes reçues · consulter son audience et sa facturation'],
      ['Secrétariat', 'Traiter les fiches, les demandes et les avis du site entier, dans la limite des permissions accordées'],
      ['Espace commercial', 'Suivre son portefeuille de prospects · planifier et historiser ses relances · reprendre les inscriptions laissées en cours · consulter ses commissions'],
      ['Administration', 'Publier et suspendre les fiches · gérer comptes, rôles et permissions · facturer et encaisser · arbitrer la modération · mesurer l’audience · consulter le journal'],
    ],
    hauteurLigne: 76,
    tailleTexte: T.petit,
  });
}

{
  const d = page({
    titre: 'Les besoins non fonctionnels',
    sous: 'Sept exigences qui ne se voient pas à l’écran, mais qui décident de l’architecture.',
  });

  const besoins = [
    ['Confidentialité', 'Ne jamais confirmer l’existence d’une ressource que l’on n’a pas le droit de voir : un brouillon, une fiche non validée ou un avis en attente répondent « introuvable ».'],
    ['Intégrité', 'Les compteurs, les numéros de facture et les propositions en attente sont protégés par des verrous : deux requêtes simultanées ne doivent pas produire un état incohérent.'],
    ['Traçabilité', 'Tout acte d’administration est journalisé avec le rôle de son auteur au moment de l’action, et le journal ne comporte aucune route d’écriture.'],
    ['Protection des données', 'Consentement explicite avant toute collecte, finalité déclarée, durées de conservation définies, et aucune donnée personnelle dans les traces d’audience.'],
    ['Performance perçue', 'Les listes sont paginées, les images servies à la taille utile, et la recherche répond sans rechargement de page.'],
    ['Accessibilité', 'Contrastes vérifiés, cibles tactiles suffisantes, interface utilisable au clavier et lisible sur téléphone.'],
    ['Maintenabilité', 'Les règles vivent à un seul endroit, nommées en français, couvertes par des tests qui échouent si on les contredit.'],
  ];

  besoins.forEach(([titre, texte], i) => {
    const colonne = i % 2;
    const rang = Math.floor(i / 2);
    carte(d, {
      x: MARGE + colonne * 650, y: d.depart + rang * 136,
      l: 610, h: 120,
      titre, texte,
      accent: [C.rouge, C.navy, C.navyMoyen, C.vert, C.navyClair, C.ambre, C.gris][i],
      tailleTitre: 19,
    });
  });
}

{
  const d = page({
    titre: 'Vingt-sept règles de gestion',
    sous: 'Elles viennent des livrables et du client. Elles ne sont pas des préférences de développement : ce sont les engagements du produit.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Règle', part: 10 },
      { titre: 'Ce qu’elle impose', part: 58 },
      { titre: 'Ce qui se passerait sans elle', part: 32 },
    ],
    lignes: [
      ['RG03', 'Seules les fiches validées sont publiques ; une autre répond « introuvable », jamais « interdit ».', 'Refuser en annonçant qu’elle existe révélerait déjà quelque chose.'],
      ['RG06', 'Un avis naît en attente de modération ; la note n’est recalculée qu’à la décision.', 'Un avis diffamatoire serait public avant d’être lu.'],
      ['RG14', 'Aucune publication de fiche sans abonnement encaissé.', 'Le service serait rendu avant d’être payé.'],
      ['RG19', 'Les fiches sponsorisées passent en tête, par rotation équitable.', 'Un seul établissement occuperait la première place en permanence.'],
      ['RG20', 'L’établissement propose, l’administration publie.', 'N’importe quel texte deviendrait public sans relecture.'],
      ['RG25', 'Permissions unitaires, et révocation immédiate des sessions.', 'Un compte suspendu resterait actif jusqu’à expiration de sa session.'],
      ['RG26', 'Le journal d’audit est en lecture seule.', 'Une trace gênante pourrait être effacée par celui qu’elle gêne.'],
      ['RG27', 'Les attributs de plateforme ne sont pas modifiables par le client.', 'Un établissement se déclarerait lui-même « vérifié ».'],
    ],
    hauteurLigne: 54,
    tailleTexte: T.mini,
  });
}

// ===========================================================================
//  03 · CONCEPTION
// ===========================================================================

separateur({
  numero: '03',
  titre: 'Conception de la solution',
  points: [
    'Étude de l’existant et analyse concurrentielle',
    'Modélisation des données selon la méthode Merise, puis des comportements en UML',
    'Maquettes fonctionnelles, identité de marque et système de design',
    'Architecture technique et conception de la sécurité',
  ],
});

{
  const d = page({
    titre: 'Ce que la phase de conception a produit',
    sous: 'Quatre livrables remis au client, qui servent encore de référence au développement.',
  });

  const livrables = [
    ['Benchmark concurrentiel', 'Une lecture sourcée, datée et chiffrée du paysage : taille du marché, acteurs réellement actifs, modèles économiques, et l’espace que personne n’occupe.'],
    ['Maquettes fonctionnelles', 'Vingt et un écrans en fil de fer, strictement en noir et blanc, déclinés en version large et en version téléphone.'],
    ['Fondation visuelle', 'Chaque décision de couleur et de caractère justifiée, avec ses contrastes vérifiés et le territoire de marque à fuir.'],
    ['Système de design', 'Quarante-quatre composants réutilisables, une échelle typographique fermée, et quatre jeux d’écrans, un par espace.'],
  ];

  livrables.forEach(([titre, texte], i) => {
    const x = MARGE + i * 320;
    d.forme({ x, y: d.depart, l: 296, h: 300, geom: 'roundRect', rayon: 14, fond: C.fond });
    d.forme({ x, y: d.depart, l: 296, h: 6, geom: 'rect', fond: [C.rouge, C.navy, C.navyMoyen, C.navyClair][i] });
    d.texte({ x: x + 24, y: d.depart + 30, l: 248, h: 30, lignes: `LIVRABLE ${i + 1}`, taille: 13, gras: true, couleur: C.rouge, espacement: 1.6 });
    d.texte({ x: x + 24, y: d.depart + 58, l: 248, h: 70, lignes: titre, taille: 23, gras: true, couleur: C.navy, interligne: 1.15 });
    d.texte({ x: x + 24, y: d.depart + 138, l: 248, h: 150, lignes: texte, taille: T.mini, couleur: C.corps, interligne: 1.45 });
  });

  encadre(d, {
    y: d.depart + 330,
    texte: 'La conception ne s’est pas arrêtée au modèle de données : elle a produit une marque, une charte et une bibliothèque d’interface, parce qu’un annuaire se juge d’abord sur la confiance qu’il inspire.',
    hauteur: 72,
  });
}

{
  const d = page({
    titre: 'Étude de l’existant : cinq familles d’acteurs',
    sous: 'Relevé des pages publiques, en octobre 2026.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Famille', part: 22 },
      { titre: 'Ce qu’elle apporte', part: 34 },
      { titre: 'Ce qui lui manque', part: 44 },
    ],
    lignes: [
      ['Annuaires généralistes', 'Couverture géographique large, forte notoriété', 'Fiches limitées aux coordonnées ; notes presque toutes à 5 sur 5 pour une poignée d’avis'],
      ['Verticaux de l’éducation', 'Fiches normalisées, comparateur, aide au choix', 'Couverture mince, parcours arrêté au lycée, avis de parents absents'],
      ['Médias éducatifs', 'Contenu éditorial utile à l’orientation', 'Aucun référentiel d’établissements, aucune comparaison possible'],
      ['Sites et réseaux des écoles', 'Information de première main, illustrée', 'Mise à jour irrégulière, budget et filières fréquemment absents'],
      ['Groupes de parents', 'Retours d’expérience concrets et crédibles', 'Avis non structurés, non rattachés à une fiche, difficiles à retrouver'],
    ],
    hauteurLigne: 58,
    tailleTexte: T.mini,
  });

  encadre(d, {
    y: d.depart + 348,
    texte: [
      { texte: 'Le concurrent le plus abouti référence 787 écoles, ', gras: true },
      { texte: 'propose un questionnaire d’orientation et un comparateur, et vend sa visibilité 300 dirhams par mois. Mais il n’en couvre que 37 à Casablanca, là où un annuaire généraliste en affiche 483 pour la même requête, et son parcours s’arrête à dix-huit ans.' },
    ],
    hauteur: 96,
  });
}

{
  const d = page({
    titre: 'La grille comparative',
    sous: 'Huit critères relevés sur six acteurs. Le résultat central : aucune colonne n’est complète.',
  });
  visuel(d, RAP('livrable-benchmark-grille'), { ratio: 1440 / 830, haut: d.depart - 6, cadre: true });
}

{
  const d = page({
    titre: 'La carte de positionnement',
    sous: 'Deux axes : de l’annuaire qui liste au conseiller qui aide à décider, et du fragment de parcours au parcours complet.',
  });
  visuel(d, RAP('livrable-benchmark-positionnement'), { ratio: 1440 / 900, haut: d.depart - 6, cadre: true });
}

{
  const d = page({
    titre: 'Les besoins traduits en récits utilisateurs',
    sous: 'Chaque récit porte son critère d’acceptation : c’est lui qui deviendra un test.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'En tant que', part: 18 },
      { titre: 'Je veux', part: 40 },
      { titre: 'Afin de', part: 42 },
    ],
    lignes: [
      ['Parent', 'filtrer les écoles par ville, type et budget', 'ne comparer que ce qui correspond à ma situation'],
      ['Parent', 'contacter l’école sans créer de compte', 'obtenir une réponse le jour même, sans formalité'],
      ['Parent', 'lire des avis modérés et datés', 'me fier à l’expérience d’autres familles, pas à une note gonflée'],
      ['Établissement', 'proposer une correction de ma fiche', 'tenir mes informations à jour sans pouvoir publier moi-même'],
      ['Commercial', 'retrouver les inscriptions laissées en cours', 'rappeler un établissement qui a commencé sa démarche'],
      ['Administration', 'refuser la publication tant que l’abonnement n’est pas encaissé', 'ne jamais rendre le service avant d’avoir été payé'],
    ],
    hauteurLigne: 58,
    tailleTexte: T.mini,
  });
}

{
  const d = page({
    titre: 'Modélisation des données : le modèle conceptuel',
    sous: 'Méthode Merise. Le modèle complet compte 33 entités ; la diapositive en montre les plus structurantes.',
  });
  visuel(d, FIG('mcd'), { ratio: 1340 / 809, haut: d.depart - 10, bas: BAS + 6 });
}

{
  const d = page({
    titre: 'Du conceptuel au relationnel',
    sous: 'Chaque association devient une clé étrangère ; chaque contrainte de lecture devient un index ou une unicité.',
  });
  visuel(d, FIG('relationnel'), { ratio: 1340 / 693, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Diagramme de classes',
    sous: 'Les classes métier et leurs responsabilités, telles qu’elles existent dans l’interface de programmation.',
  });
  visuel(d, FIG('classes'), { ratio: 1340 / 693, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Diagramme de séquence : rechercher, puis contacter',
    sous: 'Le parcours le plus fréquent, et le seul qui compte vraiment : il s’accomplit sans compte et sans frais.',
  });
  visuel(d, FIG('sequence'), { ratio: 1340 / 733, haut: d.depart - 10, bas: BAS + 6 });
}

{
  const d = page({
    titre: 'Diagramme d’activité : de la demande à la publication',
    sous: 'Trois rôles interviennent, et la publication est conditionnée à l’encaissement.',
  });
  visuel(d, FIG('activite'), { ratio: 1340 / 693, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Diagrammes d’états : la fiche et l’avis',
    sous: 'Deux objets dont le cycle de vie porte une règle de gestion à lui seul.',
  });
  visuel(d, FIG('etats'), { ratio: 1340 / 603, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Les maquettes fonctionnelles',
    sous: 'Vingt et un écrans en fil de fer, strictement en noir et blanc, avant toute discussion d’apparence.',
  });

  visuel(d, RAP('livrable-wireframe-accueil'), { ratio: 1440 / 1250, haut: d.depart - 10, bas: BAS - 86, large: 760, cadre: true });

  encadre(d, {
    y: BAS - 76,
    texte: [
      { texte: 'Le noir et blanc n’est pas une étape bâclée : ', gras: true },
      { texte: 'il empêche de juger un écran sur son apparence tant que sa structure n’est pas arrêtée. Plusieurs décisions sont nées à ce stade, dont la séparation entre la file des demandes de contact et le suivi commercial, qui occupaient d’abord le même écran.' },
    ],
    hauteur: 76,
  });
}

{
  const d = page({
    titre: 'L’identité de marque',
    sous: 'Choisir une école privée engage une famille sur plusieurs années et sur un budget réel : l’identité devait tenir deux registres à la fois.',
  });

  const blocs = [
    ['Le nom', 'écoles360 associe l’objet du service à l’idée d’une vue complète : un établissement présenté sous tous ses aspects, et non sa seule façade.'],
    ['L’univers', 'Celui du conseiller de confiance, à distance égale de l’annuaire administratif et de la promotion anxiogène faite de remises et de places limitées.'],
    ['Le registre de la confiance', 'Un bleu marine, couleur des uniformes et des institutions. Il signe la marque, la navigation, les noms d’établissements et les preuves affichées.'],
    ['Le registre de l’engagement', 'Un rouge, celui du « 360 » du logo, strictement réservé aux actions : rechercher, contacter, s’inscrire. Il ne signifie jamais une erreur.'],
  ];

  blocs.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + (i % 2) * 650, y: d.depart + Math.floor(i / 2) * 170,
      l: 610, h: 152,
      titre, texte,
      accent: [C.navy, C.navyMoyen, C.navy, C.rouge][i],
      tailleTitre: 20,
    });
  });

  d.image({ x: MARGE + 220, y: d.depart + 358, l: 240, h: 112, fichier: RAP('logo-ecoles360') });
  d.forme({ x: MARGE + 540, y: d.depart + 352, l: 450, h: 124, geom: 'roundRect', rayon: 12, fond: C.navy });
  d.image({ x: MARGE + 640, y: d.depart + 358, l: 240, h: 112, fichier: RAP('logo-ecoles360-fonce') });
}

{
  const d = page({
    titre: 'La fondation visuelle : une palette justifiée',
    sous: 'Règle 60-30-10 : les neutres laissent la page respirer, la structure organise, l’accent reste rare.',
  });
  visuel(d, RAP('livrable-fondation-palette'), { ratio: 1440 / 1050, haut: d.depart - 10, bas: BAS, large: 820, cadre: true });
}

{
  const d = page({
    titre: 'Couleur et accessibilité',
    sous: 'Chaque paire de couleurs a été vérifiée au regard des règles WCAG 2.1, et deux décisions en découlent.',
  });

  carte(d, {
    x: MARGE, y: d.depart, l: 610, h: 230,
    titre: 'Deux rouges, et non un seul',
    texte: 'Le rouge du logo est vif et reconnaissable, mais trop clair pour porter du texte blanc en petite taille. Un second rouge, plus sombre, sert donc aux boutons et aux liens : son contraste sur fond clair atteint le niveau AA. L’identité garde sa couleur, la lisibilité garde la sienne.',
    accent: C.rouge,
  });

  carte(d, {
    x: MARGE + 650, y: d.depart, l: 610, h: 230,
    titre: 'Le rouge d’action n’est jamais une erreur',
    texte: 'L’erreur est portée par un bordeaux distinct, toujours accompagné d’une icône et d’un message. Un bouton rouge n’est donc jamais une alerte, et une alerte n’est jamais prise pour un bouton. Le vert est réservé au succès et à la messagerie instantanée, l’ambre à l’attente et aux étoiles.',
    accent: C.rougeFonce,
  });

  tableau(d, {
    x: MARGE, y: d.depart + 262, l: UTILE,
    colonnes: [
      { titre: 'Paire de couleurs', part: 34 },
      { titre: 'Rapport de contraste', part: 22 },
      { titre: 'Niveau atteint', part: 18 },
      { titre: 'Usage', part: 26 },
    ],
    lignes: [
      ['Encre sur fond clair', '16,8 : 1', 'AAA', 'Titres et corps de texte'],
      ['Blanc sur bleu nuit', '12,4 : 1', 'AAA', 'Bandeaux et panneaux sombres'],
      ['Blanc sur rouge d’action', '4,9 : 1', 'AA', 'Bouton principal'],
      ['Texte secondaire sur fond clair', '5,7 : 1', 'AA', 'Métadonnées des cartes'],
    ],
    hauteurLigne: 44,
    tailleTexte: T.mini,
  });
}

{
  const d = page({
    titre: 'La typographie',
    sous: 'Deux usages distincts : le titrage, qui doit avoir une voix, et l’interface, qui doit disparaître.',
  });
  visuel(d, RAP('livrable-fondation-typographie'), { ratio: 1440 / 980, haut: d.depart - 10, bas: BAS, large: 840, cadre: true });
}

{
  const d = page({
    titre: 'Le système de design : les couleurs nommées',
    sous: 'Un ensemble de décisions nommées et documentées, réutilisables d’un écran à l’autre.',
  });
  visuel(d, RAP('livrable-ds-couleurs'), { ratio: 1020 / 980, haut: d.depart - 10, bas: BAS, large: 620, cadre: true });
}

{
  const d = page({
    titre: 'Le système de design : les composants',
    sous: 'Quarante-quatre composants réutilisables, déclinés en quatre jeux d’écrans, un par espace de la plateforme.',
  });

  visuel(d, RAP('livrable-ds-composants'), { ratio: 1020 / 1010, haut: d.depart - 10, bas: BAS - 96, large: 470, cadre: true });

  const fondations = [
    ['Échelle fermée', 'Onze tailles de texte nommées, de la bannière au libellé de pastille. Aucune valeur en dehors de cette liste.'],
    ['Rayons et espacements', 'Six rayons d’arrondi et une grille d’espacement à base unique : les écrans se ressemblent sans qu’on ait à y penser.'],
    ['Quatre thèmes de navigation', 'Un par espace, pour qu’un utilisateur reconnaisse immédiatement où il se trouve.'],
  ];

  fondations.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + 700, y: d.depart + i * 146,
      l: 560, h: 130,
      titre, texte,
      accent: [C.navy, C.navyMoyen, C.navyClair][i],
      tailleTitre: 19,
    });
  });
}

{
  const d = page({
    titre: 'Le prototypage haute fidélité',
    sous: 'Les maquettes définitives appliquent le système de design aux structures validées en fil de fer.',
  });

  const points = [
    ['45 écrans', 'La totalité du produit, dans leurs différents états : chargement, liste vide, erreur de saisie, et variantes selon le rôle connecté.'],
    ['Une conséquence directe', 'Les écrans ayant été arbitrés avant le développement, les discussions pendant la réalisation ont porté sur le comportement et les règles, jamais sur l’apparence.'],
    ['Un inventaire de recette', 'Chaque écran construit est confronté à sa maquette, bloc par bloc. C’est ce qui permet d’annoncer 37 écrans achevés sur 45 sans approximation.'],
  ];

  points.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE, y: d.depart + i * 150,
      l: UTILE, h: 134,
      titre, texte,
      accent: [C.rouge, C.navy, C.navyMoyen][i],
      tailleTitre: 22,
    });
  });

  encadre(d, {
    y: d.depart + 462,
    texte: 'Le maquettage a coûté du temps au début du stage. Il en a fait gagner davantage ensuite : aucune reprise d’écran n’a été nécessaire pour une raison d’apparence.',
    hauteur: 72,
    accent: C.gris,
    fond: C.fond,
  });
}

{
  const d = page({
    titre: 'L’architecture technique',
    sous: 'Une interface sans pouvoir, une interface de programmation qui porte seule les règles.',
  });
  visuel(d, FIG('architecture'), { ratio: 1180 / 623, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Les technologies retenues',
    sous: 'Chaque choix se justifie par une contrainte du sujet, et non par une préférence.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Couche', part: 20 },
      { titre: 'Technologie', part: 22 },
      { titre: 'Pourquoi celle-ci', part: 58 },
    ],
    lignes: [
      ['Interface web', 'Bibliothèque de composants + typage statique', 'Le système de design se traduit directement en composants réutilisables, et le typage interdit d’afficher un champ qui n’existe pas.'],
      ['Interface de programmation', 'Cadriciel à modules et intercepteurs', 'Les contrôles transversaux — session, rôle, permission, validation, journalisation — s’appliquent sans être réécrits route par route.'],
      ['Accès aux données', 'Correspondance objet-relationnel typée', 'Le schéma est décrit une fois, et toute requête qui ne lui correspond pas échoue à la compilation plutôt qu’en production.'],
      ['Base de données', 'Moteur relationnel', 'Transactions, contraintes d’unicité et verrous de ligne : les trois mécanismes sur lesquels reposent les invariants du produit.'],
      ['Sessions', 'Serveur de clés en mémoire', 'Une session doit pouvoir être détruite à la seconde, sans attendre l’expiration d’un jeton.'],
      ['Conteneurs', 'Images et composition de services', 'La même pile tourne sur le poste de développement, dans l’intégration continue et sur le serveur.'],
    ],
    hauteurLigne: 58,
    tailleTexte: T.mini,
  });
}

{
  const d = page({
    titre: 'La conception de la sécurité',
    sous: 'Quatre questions posées avant qu’une route protégée ne s’exécute.',
  });
  visuel(d, FIG('controle-acces'), { ratio: 1300 / 618, haut: d.depart - 6 });
}

// ===========================================================================
//  04 · DÉVELOPPEMENT ET INTERFACES
// ===========================================================================

separateur({
  numero: '04',
  titre: 'Développement et interfaces',
  points: [
    'Le site public : chercher, comparer, contacter',
    'L’espace établissement et le back-office d’administration',
    'Le secrétariat du site et ses permissions déléguées',
    'La gestion de la relation client, de la prospection à l’encaissement',
  ],
});

{
  const d = page({
    titre: 'L’organisation du développement',
    sous: 'Par parcours, et non par couche technique.',
  });

  carte(d, {
    x: MARGE, y: d.depart, l: 610, h: 220,
    titre: 'Pourquoi pas couche par couche',
    texte: 'Construire d’abord toute la base de données, puis toute l’interface de programmation, puis toute l’interface aurait repoussé la première démonstration à la fin du stage. Or plusieurs règles n’ont été tranchées qu’à la vue d’un écran en fonctionnement : il fallait montrer tôt, et souvent.',
    accent: C.rouge,
  });

  carte(d, {
    x: MARGE + 650, y: d.depart, l: 610, h: 220,
    titre: 'Un parcours à la fois, de bout en bout',
    texte: 'Chaque parcours a été construit du schéma de données jusqu’à l’écran : la recherche, puis la fiche, puis la demande de contact, puis l’avis, puis la publication. Chacun était démontrable avant que le suivant ne commence.',
    accent: C.navy,
  });

  const jalons = [
    ['Semaine 3', 'Première recherche fonctionnelle de bout en bout'],
    ['Semaine 6', 'Fiche publique, demande de contact et modération des avis'],
    ['Semaine 9', 'Espace établissement et back-office d’administration'],
    ['Semaine 12', 'Chaîne commerciale, facturation et journal d’audit'],
  ];

  jalons.forEach(([quand, quoi], i) => {
    const x = MARGE + i * 320;
    d.forme({ x, y: d.depart + 256, l: 296, h: 116, geom: 'roundRect', rayon: 12, fond: C.fond });
    d.texte({ x: x + 22, y: d.depart + 276, l: 252, h: 24, lignes: quand, taille: 14, gras: true, couleur: C.rouge, espacement: 1.4, majuscules: true });
    d.texte({ x: x + 22, y: d.depart + 304, l: 252, h: 64, lignes: quoi, taille: T.mini, couleur: C.corps, interligne: 1.4 });
  });

  encadre(d, {
    y: d.depart + 400,
    texte: 'Cette organisation a une conséquence qu’on mesure mal : à aucun moment du stage il n’y a eu de version « qui ne marche pas encore ». Il y a eu des versions incomplètes, toujours démontrables.',
    hauteur: 72,
    accent: C.gris,
    fond: C.fond,
  });
}

const ecran = (titre, sous, fichier, explications, ratio) => {
  const d = page({ titre, sous });
  visuel(d, RAP(fichier), { ratio, haut: d.depart - 10, bas: BAS - 118, cadre: true });

  d.forme({ x: MARGE, y: BAS - 104, l: UTILE, h: 102, geom: 'roundRect', rayon: 12, fond: C.fond });
  explications.forEach((texte, i) => {
    const l = (UTILE - 48 - (explications.length - 1) * 24) / explications.length;
    d.texte({
      x: MARGE + 24 + i * (l + 24), y: BAS - 84, l, h: 72,
      lignes: [{ texte: `0${i + 1}`, gras: true, couleur: C.rouge, taille: 13 }, { texte, avant: 4 }],
      taille: T.mini, couleur: C.corps, interligne: 1.35,
    });
  });
  return d;
};

ecran(
  'Le site public : la page d’accueil',
  'La recherche tient en deux gestes : un type d’établissement, une ville.',
  'public-accueil',
  [
    'Le formulaire de recherche occupe le premier écran : c’est la seule action que la page demande.',
    'Les indicateurs du catalogue annoncent la couverture réelle, sans chiffre inventé.',
    'La sélection d’établissements applique déjà la rotation équitable entre fiches sponsorisées.',
  ],
  2160 / 2250,
);

ecran(
  'Le site public : les résultats',
  'Une liste de cartes et une carte géographique, qui se répondent.',
  'public-resultats',
  [
    'Chaque carte porte exactement ce qui permet de trancher : visuel, nom, quartier, note, budget, contact.',
    'Les fiches sponsorisées apparaissent en tête sans jamais évincer un résultat pertinent.',
    'Les filtres se cumulent et restent visibles : on sait toujours pourquoi la liste est ce qu’elle est.',
  ],
  2160 / 1950,
);

ecran(
  'Le site public : la fiche d’établissement',
  'Tout ce qu’une famille doit savoir avant d’appeler, dans un ordre qui n’est pas celui de la base de données.',
  'public-fiche',
  [
    'Les informations pédagogiques précèdent le budget : la qualité avant le prix.',
    'Les avis sont datés, modérés, et l’établissement dispose d’un droit de réponse public.',
    'Le contact est permanent à l’écran : appel, messagerie instantanée, ou formulaire avec consentement.',
  ],
  2160 / 2100,
);

ecran(
  'L’inscription des établissements',
  'Le seul endroit du site public où l’on parle d’argent.',
  'public-inscription',
  [
    'Les formules de visibilité sont présentées côte à côte, sans tarif public : le prix se négocie.',
    'Le formulaire est découpé en étapes, et une inscription interrompue n’est pas perdue.',
    'Une inscription laissée en cours alimente directement le portefeuille des commerciaux.',
  ],
  2160 / 2250,
);

ecran(
  'L’espace établissement : le tableau de bord',
  'Ce que l’école voit de sa propre fiche.',
  'espace-tableau-de-bord',
  [
    'L’audience du mois, les demandes reçues et les avis en attente de réponse, en un écran.',
    'Les compteurs sont ceux de la facturation : l’établissement voit ce qui lui sera facturé.',
    'Les accès rapides mènent aux trois seules actions qu’il peut entreprendre.',
  ],
  2160 / 1950,
);

ecran(
  'L’espace établissement : l’éditeur de fiche',
  'L’établissement propose, l’administration publie.',
  'espace-fiche',
  [
    'Aucune modification n’est publiée directement : elle est déposée comme proposition.',
    'Une seule proposition reste en attente à la fois, garantie par un verrou et non par l’interface.',
    'Les attributs de plateforme — vérifié, sponsorisé, premium, note — n’apparaissent pas dans ce formulaire.',
  ],
  2160 / 1800,
);

{
  const d = page({
    titre: 'Le back-office : une structure unifiée',
    sous: 'Dix-sept écrans d’administration qui se ressemblent assez pour qu’on n’ait jamais à les réapprendre.',
  });

  const elements = [
    ['Compteurs de file', 'Chaque entrée de navigation porte le nombre d’éléments qui attendent une décision. On sait quoi faire avant d’avoir ouvert un écran.'],
    ['Boutons d’accès rapide', 'Les actions les plus fréquentes d’un écran sont réunies au même endroit, dans le même ordre, d’un écran à l’autre.'],
    ['Notifications d’alerte', 'Les événements qui demandent une attention immédiate — abonnement expiré, solde bas, signalement — remontent au même emplacement.'],
    ['Messages d’erreur', 'Le message affiché est celui que le serveur a produit, en français, jamais une reformulation de l’interface.'],
    ['États d’écran', 'Chargement, liste vide, filtre sans résultat, erreur : les quatre états sont dessinés pour chaque écran, pas seulement le cas nominal.'],
    ['Trafic et statistiques', 'Les mêmes graphiques, les mêmes périodes et les mêmes filtres, qu’il s’agisse d’une fiche ou du site entier.'],
  ];

  elements.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + (i % 3) * 428, y: d.depart + Math.floor(i / 3) * 196,
      l: 404, h: 178,
      titre, texte,
      accent: [C.rouge, C.navy, C.ambre, C.rougeFonce, C.navyMoyen, C.navyClair][i],
      tailleTitre: 19,
    });
  });

  encadre(d, {
    y: d.depart + 406,
    texte: 'Un back-office se juge au temps qu’il fait perdre. Unifier la structure n’est pas une coquetterie : c’est ce qui permet à une secrétaire de prendre en main un écran qu’elle n’a jamais ouvert.',
    hauteur: 72,
    accent: C.gris,
    fond: C.fond,
  });
}

ecran(
  'Le back-office : le tableau de bord',
  'L’état du site en un écran : activité, files à traiter, audience, prospection et facturation.',
  'admin-tableau-de-bord',
  [
    'Chaque compteur est cliquable et mène à la file correspondante, filtrée.',
    'Les chiffres d’audience ne contiennent aucune donnée personnelle : ils mesurent une audience, pas des personnes.',
    'Les alertes de facturation apparaissent avant l’échéance, pas après.',
  ],
  2160 / 2100,
);

ecran(
  'Le back-office : la gestion des établissements',
  'Publier, suspendre, poser un badge de plateforme, examiner une proposition de modification.',
  'admin-etablissements',
  [
    'Le statut de chaque fiche est visible d’un coup d’œil, avec le motif de sa situation.',
    'La publication est refusée tant que l’abonnement n’est pas encaissé : la règle est portée par le serveur.',
    'Chaque décision est inscrite au journal d’audit avec le rôle de son auteur.',
  ],
  2160 / 1950,
);

ecran(
  'Le secrétariat du site',
  'Le personnel du site, et non l’employé d’une école : une permission vaut pour tout le catalogue.',
  'admin-secretariat',
  [
    'Chaque permission s’accorde et se révoque individuellement, et porte la mention de qui l’a accordée.',
    'La révocation prend effet sans attendre l’expiration de la session en cours.',
    'Ce que le secrétariat ne reçoit jamais : la facturation, le suivi commercial et le journal d’audit.',
  ],
  2160 / 1320,
);

{
  const d = page({
    titre: 'Pourquoi un annuaire a besoin d’un CRM',
    sous: 'Le site public est gratuit : il ne produit aucun revenu par lui-même.',
  });

  carte(d, {
    x: MARGE, y: d.depart, l: UTILE, h: 150,
    titre: 'Sans chaîne de prospection outillée, le catalogue ne se remplit pas',
    texte: 'Les recettes viennent des établissements qui achètent leur visibilité, et un établissement ne s’inscrit presque jamais spontanément : il est identifié, appelé, relancé, convaincu, puis facturé. La gestion de la relation client n’est donc pas un module annexe greffé sur l’administration — c’est l’un des quatre espaces de la plateforme, avec son pipeline, ses rôles et sa comptabilité de commissions.',
    accent: C.rouge,
  });

  visuel(d, FIG('pipeline-crm'), { ratio: 1300 / 501, haut: d.depart + 170, bas: BAS });
}

ecran(
  'Le CRM : le suivi des prospects',
  'Six étapes reprises de la façon dont l’entreprise suit déjà ses clients auto-écoles.',
  'admin-crm',
  [
    'Un prospect entre par un formulaire laissé en cours, un appel entrant ou une saisie manuelle.',
    'L’attribution d’un dossier est un acte d’administration : un conseiller ne s’attribue pas lui-même une commission.',
    'Chaque relance est datée, porte son canal, et n’est jamais écrasée par la suivante.',
  ],
  2160 / 1800,
);

{
  const d = page({
    titre: 'Du prospect à la commission',
    sous: 'Trois gestes volontairement distincts, et une commission qui attend son contrôle.',
  });

  visuel(d, FIG('facturation'), { ratio: 1300 / 391, haut: d.depart - 6, bas: BAS - 172 });

  carte(d, {
    x: MARGE, y: BAS - 160, l: 610, h: 152,
    titre: 'Pourquoi trois gestes et non un bouton',
    texte: 'Ouvrir un contrat, émettre une facture et enregistrer l’encaissement sont trois faits différents. Les fondre aurait écrit dans les comptes un règlement qui n’a pas eu lieu.',
    accent: C.navy,
  });

  carte(d, {
    x: MARGE + 650, y: BAS - 160, l: 610, h: 152,
    titre: 'Deux invariants sous verrou',
    texte: 'La numérotation des factures doit former une séquence annuelle continue, sans trou ni doublon. Le plafond mensuel de vues ne doit jamais être dépassé. Les deux s’obtiennent sous verrou de ligne, jamais par une lecture suivie d’une écriture.',
    accent: C.rouge,
  });
}

ecran(
  'L’écran des commerciaux',
  'Chiffre d’affaires apporté par chacun, ventilé par origine, et commission correspondante.',
  'admin-commerciaux',
  [
    'Le taux de commission est propre à chaque conseiller ; sans taux négocié, le paramètre global s’applique.',
    'Les planchers de tarification bornent la négociation par le bas, jamais par le haut.',
    'Une commission naît « à valider », passe « validée » après contrôle de la direction, et n’est réglée qu’ensuite.',
  ],
  2160 / 1650,
);

ecran(
  'L’espace commercial',
  'Son portefeuille, son agenda de relances, ses commissions — et jamais le portefeuille d’un autre.',
  'commercial-tableau-de-bord',
  [
    'Les inscriptions laissées en cours sont visibles de tous tant que personne ne les a prises.',
    'Dès qu’un conseiller s’en saisit, elle lui appartient et disparaît de la liste des autres.',
    'Le second à cliquer reçoit un refus explicite, et non un écrasement silencieux.',
  ],
  2160 / 1800,
);

ecran(
  'Le journal d’audit',
  'La trace des décisions de publication, des permissions, des comptes et de la facturation.',
  'admin-journal',
  [
    'Aucune route de modification ni de suppression n’existe : la règle est structurelle, pas déclarative.',
    'Le rôle de l’acteur est figé au moment de l’écriture : un changement de rôle ne réécrit pas l’histoire.',
    'Le journal est filtrable par acteur, par action et par période, et exportable.',
  ],
  2160 / 1950,
);

{
  const d = page({
    titre: 'Le contrat d’échange entre l’interface et l’API',
    sous: 'Une convention unique, qui évite de réinventer le dialogue à chaque écran.',
  });

  const regles = [
    ['Une enveloppe unique', 'Toute réponse porte les données, leurs métadonnées et les liens de pagination, au même endroit et sous le même nom. L’interface n’a qu’une façon de lire une réponse.'],
    ['Des erreurs à deux faces', 'Un code stable destiné au programme, qui ne change jamais une fois publié, et un message en français affiché tel quel par l’interface, qui ne le reformule pas.'],
    ['Des nombres en chaînes', 'Identifiants et montants circulent en chaînes de caractères. Un identifiant long arrondi par le navigateur désignerait un autre établissement ; un centime perdu fausserait une facture.'],
    ['Une validation sévère', 'Un champ non déclaré fait échouer la requête. C’est ce qui écarte par construction les attributs de plateforme d’une charge utile cliente, sans règle écrite pour chacun.'],
  ];

  regles.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + (i % 2) * 650, y: d.depart + Math.floor(i / 2) * 200,
      l: 610, h: 180,
      titre, texte,
      accent: [C.navy, C.rouge, C.navyMoyen, C.rougeFonce][i],
      tailleTitre: 21,
    });
  });

  encadre(d, {
    y: d.depart + 418,
    texte: 'Ces quatre conventions tiennent en une page de documentation. Elles ont supprimé la quasi-totalité des allers-retours entre l’interface et l’API pendant le développement.',
    hauteur: 72,
    accent: C.gris,
    fond: C.fond,
  });
}

// ===========================================================================
//  05 · TESTS, DÉPLOIEMENT ET BILAN
// ===========================================================================

separateur({
  numero: '05',
  titre: 'Tests, déploiement et bilan',
  points: [
    'Une campagne de 451 tests jouée contre de véritables services',
    'Intégration continue, conteneurisation et mise en production',
    'Exploitation, sauvegardes et protection des données personnelles',
    'État d’avancement, difficultés et perspectives',
  ],
});

{
  const d = page({
    titre: 'La stratégie de tests',
    sous: 'Trois partis pris, qui expliquent la forme de la campagne.',
  });
  visuel(d, FIG('tests'), { ratio: 1240 / 536, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Le plan de tests fonctionnels',
    sous: 'Les scénarios les plus représentatifs. Chacun vérifie une règle de gestion par son comportement observable.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Scénario', part: 26 },
      { titre: 'Comportement attendu', part: 56 },
      { titre: 'Règle', part: 18 },
    ],
    lignes: [
      ['Recherche filtrée', 'Seules les fiches validées remontent ; les sponsorisées précèdent sans évincer.', 'RG03 · RG19'],
      ['Fiche non publiée', 'La ressource répond « introuvable », jamais « interdit ».', 'RG03'],
      ['Demande de contact', 'Le dépôt est refusé sans consentement explicite.', 'RG09'],
      ['Modération d’un avis', 'L’avis naît en attente ; la note moyenne est recalculée à la décision.', 'RG06 · RG08'],
      ['Proposition de fiche', 'Aucune écriture directe ; une seule proposition en attente à la fois.', 'RG20'],
      ['Publication conditionnelle', 'La validation est refusée tant que l’abonnement n’est pas encaissé.', 'RG14'],
      ['Plafond de vues', 'Le compteur s’arrête au plafond, y compris sous accès simultanés.', 'RG12'],
      ['Permission déléguée', 'Accordée, elle ouvre l’écran ; révoquée, elle le referme immédiatement.', 'RG05 · RG25'],
      ['Journal d’audit', 'Aucune route de modification ni de suppression n’existe.', 'RG26'],
    ],
    hauteurLigne: 48,
    tailleTexte: T.mini,
  });
}

{
  const d = page({
    titre: 'Du poste de travail au serveur',
    sous: 'Le serveur ne compile rien : il désigne une version déjà construite et éprouvée.',
  });
  visuel(d, FIG('livraison'), { ratio: 1300 / 508, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Exploitation, sauvegardes et maintenance',
    sous: 'Ce qu’il faut prévoir pour qu’un service reste en vie après sa mise en ligne.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Mesure', part: 24 },
      { titre: 'Ce qui est prévu', part: 52 },
      { titre: 'État', part: 24 },
    ],
    lignes: [
      ['Santé des services', 'Une route de contrôle par service, interrogée par le gestionnaire de conteneurs, qui redémarre ce qui ne répond plus.', { texte: 'Vérifié', couleur: C.vertFonce, gras: true }],
      ['Mises à jour', 'Les images portent une version ; la mise à jour consiste à en désigner une autre, et le retour arrière à désigner la précédente.', { texte: 'Vérifié', couleur: C.vertFonce, gras: true }],
      ['Analyse de performance', 'Mesure des temps de réponse sous charge, et des requêtes les plus coûteuses.', { texte: 'À conduire', couleur: C.ambreFonce, gras: true }],
      ['Journaux d’exploitation', 'Journaux applicatifs horodatés, distincts du journal d’audit métier, et sans donnée personnelle.', { texte: 'Vérifié', couleur: C.vertFonce, gras: true }],
      ['Sauvegardes', 'Sauvegarde quotidienne de la base et du volume des médias, conservée hors du serveur.', { texte: 'Préparé', couleur: C.ambreFonce, gras: true }],
      ['Restauration', 'Procédure de remise en service documentée pas à pas.', { texte: 'À éprouver', couleur: C.ambreFonce, gras: true }],
    ],
    hauteurLigne: 60,
    tailleTexte: T.mini,
  });

  encadre(d, {
    y: d.depart + 400,
    texte: [
      { texte: 'Une sauvegarde qu’on n’a jamais restaurée n’est pas une sauvegarde. ', gras: true },
      { texte: 'C’est la raison pour laquelle cette ligne est annoncée « à éprouver » plutôt que « faite » : le serveur définitif n’était pas disponible pendant le stage.' },
    ],
    hauteur: 72,
    accent: C.ambreFonce,
    fond: C.ambreTeinte,
  });
}

{
  const d = page({
    titre: 'La protection des données personnelles',
    sous: 'La plateforme collecte des données de familles : la loi 09-08 s’applique, et la déclaration en découle.',
  });

  const volets = [
    ['Ce qui est collecté', 'Nom, moyen de contact et message d’une demande ; adresse électronique et rôle d’un compte ; aucune donnée d’un visiteur qui ne fait que consulter.'],
    ['Le consentement', 'Une case à cocher explicite, non pré-remplie, dont le refus bloque le dépôt. La date du consentement est conservée avec la demande.'],
    ['Les finalités', 'Mettre une famille en relation avec un établissement, et permettre à l’exploitant de gérer son service. Rien d’autre.'],
    ['Les durées', 'Chaque catégorie a sa durée de conservation, et le journal d’audit est purgé au-delà de trois ans.'],
    ['Les traces d’audience', 'Écrites côté serveur, sans identifiant de visiteur ni adresse réseau : elles mesurent une audience, pas des personnes.'],
    ['La déclaration', 'Les éléments techniques du dossier ont été réunis ; le dépôt relève de l’entreprise, qui en est le responsable de traitement.'],
  ];

  volets.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + (i % 3) * 428, y: d.depart + Math.floor(i / 3) * 196,
      l: 404, h: 178,
      titre, texte,
      accent: [C.navy, C.rouge, C.navyMoyen, C.navyClair, C.vert, C.ambre][i],
      tailleTitre: 19,
    });
  });
}

{
  const d = page({
    titre: 'Où en est le projet',
    sous: 'Les écrans partiels ne tiennent pas, pour l’essentiel, à un travail inabouti.',
  });
  visuel(d, FIG('avancement'), { ratio: 1240 / 491, haut: d.depart - 6 });
}

{
  const d = page({
    titre: 'Ce qui reste en attente d’une décision',
    sous: 'Neuf points ont été consignés plutôt que devinés : une règle inventée se découvre à la recette, au moment le plus coûteux.',
  });

  const attentes = [
    ['La place du paiement à la vue', 'La règle de publication exige un abonnement encaissé. Le paiement à la vue s’y substitue-t-il, ou s’y ajoute-t-il ?'],
    ['Les montants des planchers', 'Les planchers de tarification sont en place et bornent la négociation. Leurs montants appartiennent au client.'],
    ['La définition de deux indicateurs', 'Ce qu’est une « visite » et ce qu’est le « taux de contact » décide de ce que mesurent les statistiques.'],
    ['Le compte d’envoi de courriel', 'Les notifications sont écrites et testées ; il manque le compte d’expédition de l’entreprise.'],
    ['Les mentions légales', 'Raison sociale, identifiant fiscal et responsable de traitement figurent sur les factures et dans le dossier de déclaration.'],
    ['L’alimentation du catalogue', 'Le fichier de départ des établissements conditionne la couverture au lancement.'],
  ];

  attentes.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + (i % 2) * 650, y: d.depart + Math.floor(i / 2) * 150,
      l: 610, h: 134,
      titre, texte,
      accent: C.ambre, fond: C.blanc,
      tailleTitre: 19,
    });
  });

  encadre(d, {
    y: d.depart + 460,
    texte: 'Ces points sont des arbitrages, pas des manques techniques. Chacun est accompagné des options possibles et de leurs conséquences, pour que la décision se prenne en connaissance de cause.',
    hauteur: 70,
    accent: C.gris,
    fond: C.fond,
  });
}

{
  const d = page({
    titre: 'Les difficultés rencontrées',
    sous: 'Trois d’entre elles ont changé ma façon de travailler.',
  });

  const difficultes = [
    [
      'Un modèle corrigé en cours de route',
      'Le secrétariat était conçu comme l’employé d’une école, rattaché à sa fiche. Le client a corrigé cette lecture : c’est le personnel du site. La conséquence a traversé toutes les couches — le rattachement a disparu du modèle, les routes de l’espace établissement se sont refermées, un écran a dû être créé. La leçon : une erreur de modèle coûte d’autant plus cher qu’elle est découverte tard.',
    ],
    [
      'Une documentation qui se contredit',
      'Les livrables et les maquettes divergeaient sur treize points, dont le moment où une commission est créditée. Chaque contradiction a été relevée, documentée, et soumise au client plutôt que tranchée seule. La leçon : quand deux sources se contredisent, la bonne réponse n’est pas de choisir, c’est de demander.',
    ],
    [
      'Douter de son propre code',
      'Une erreur intermittente de connexion à la base, pendant les tests, venait du relais de port de l’environnement de développement — jamais du code ni du serveur. J’ai perdu du temps à chercher au mauvais endroit. La leçon : avant de corriger, établir ce qui est vrai, et rendre les erreurs visibles plutôt que silencieuses.',
    ],
  ];

  difficultes.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE, y: d.depart + i * 168,
      l: UTILE, h: 150,
      titre, texte,
      accent: [C.rouge, C.navy, C.navyMoyen][i],
      tailleTitre: 21,
    });
  });
}

{
  const d = page({
    titre: 'Bilan personnel',
    sous: 'Ce stage aura surtout appris la différence entre faire fonctionner un programme et en répondre.',
  });

  const acquis = [
    ['Les règles vivent à un seul endroit', 'Une interface qui masque un bouton ne protège rien. Tout contrôle est porté par le serveur, et l’interface ne fait que refléter ce qu’il autorise déjà.'],
    ['Une règle non testée n’est pas une règle', 'Tant qu’aucun test n’échoue lorsqu’on la contredit, elle n’est qu’une intention. Les 451 tests ne mesurent pas une qualité : ils rendent les règles opposables.'],
    ['Distinguer ce que l’on sait de ce que l’on suppose', 'Une règle inventée compile, passe les tests, et se découvre à la recette. Neuf points ouverts valent mieux qu’une décision prise à la place du client.'],
  ];

  acquis.forEach(([titre, texte], i) => {
    const x = MARGE + i * 428;
    d.forme({ x, y: d.depart, l: 404, h: 300, geom: 'roundRect', rayon: 14, fond: C.fond });
    d.forme({ x, y: d.depart, l: 404, h: 6, geom: 'rect', fond: [C.rouge, C.navy, C.navyMoyen][i] });
    d.texte({ x: x + 26, y: d.depart + 30, l: 352, h: 30, lignes: `0${i + 1}`, taille: 15, gras: true, couleur: C.rouge, espacement: 1.6 });
    d.texte({ x: x + 26, y: d.depart + 58, l: 352, h: 86, lignes: titre, taille: 22, gras: true, couleur: C.navy, interligne: 1.2 });
    d.texte({ x: x + 26, y: d.depart + 156, l: 352, h: 130, lignes: texte, taille: T.mini, couleur: C.corps, interligne: 1.45 });
  });

  encadre(d, {
    y: d.depart + 330,
    texte: [
      { texte: 'Un prototype se juge à ce qu’il montre ; un produit destiné à l’exploitation se juge à ce qu’il refuse, ', gras: true },
      { texte: 'à ce qu’il trace et à ce qu’il laisse vérifier. Les notions d’authentification, de session, de contrôle d’accès et de protection des données, abordées en formation, ont trouvé ici un terrain où chacune devait produire un comportement observable.' },
    ],
    hauteur: 96,
  });
}

{
  const d = page({
    titre: 'Les perspectives',
    sous: 'Elles prolongent ce travail sans remettre en cause l’architecture retenue.',
  });

  const horizons = [
    ['Court terme', C.rouge, [
      'Clôturer les neuf décisions en attente avec le client',
      'Éprouver le chiffrement du transport et le serveur frontal',
      'Restaurer une sauvegarde pour valider la procédure',
      'Ouvrir le service et alimenter le catalogue',
    ]],
    ['Moyen terme', C.navy, [
      'Campagne de mesure de performance sous charge',
      'Revue de sécurité conduite par un tiers',
      'Module de gestion des contacts côté établissement',
      'Comparateur d’établissements côte à côte',
    ]],
    ['Long terme', C.navyClair, [
      'Rendu des pages publiques côté serveur pour le référencement',
      'Version en écriture de droite à gauche',
      'Historique des frais d’une année sur l’autre',
      'Extension du parcours au supérieur et à la formation',
    ]],
  ];

  horizons.forEach(([titre, couleur, items], i) => {
    const x = MARGE + i * 428;
    d.forme({ x, y: d.depart, l: 404, h: 340, geom: 'roundRect', rayon: 14, fond: C.blanc, trait: { couleur: C.filet, epaisseur: 1.2 } });
    d.forme({ x, y: d.depart, l: 404, h: 6, geom: 'rect', fond: couleur });
    d.texte({ x: x + 26, y: d.depart + 32, l: 352, h: 34, lignes: titre, taille: 24, gras: true, couleur: C.navy });
    puces(d, {
      x: x + 26, y: d.depart + 80, l: 352, h: 240,
      items, taille: T.mini, couleur: C.corps, interligne: 1.4, avant: 14,
    });
  });

  encadre(d, {
    y: d.depart + 370,
    texte: 'La chaîne principale fonctionne de bout en bout. Ce qui reste n’est pas une reprise : c’est la suite.',
    hauteur: 64,
    accent: C.vertFonce,
    fond: C.vertTeinte,
  });
}

{
  const d = presentation.diapositive({
    fond: { de: C.navy, vers: C.navyFonce, angle: 2700000 },
    nom: 'Merci',
    transition: 'fade',
  });

  d.forme({ x: 0, y: 0, l: 10, h: HAUTEUR, fond: C.rouge, anime: false });

  const chiffres = [
    ['45', 'écrans'],
    ['135', 'routes d’API'],
    ['33', 'entités'],
    ['27', 'règles de gestion'],
    ['451', 'tests passants'],
  ];

  chiffres.forEach(([valeur, libelle], i) => {
    const x = MARGE + i * 254;
    d.texte({ x, y: 150, l: 236, h: 70, lignes: valeur, taille: 52, gras: true, couleur: C.blanc });
    d.texte({ x, y: 222, l: 236, h: 30, lignes: libelle, taille: T.mini, couleur: C.faible });
  });

  d.forme({ x: MARGE, y: 300, l: 120, h: 4, fond: C.rouge });

  d.texte({
    x: MARGE, y: 356, l: UTILE, h: 120,
    lignes: 'Merci de votre attention.',
    taille: 60, gras: true, couleur: C.blanc,
  });

  d.texte({
    x: MARGE, y: 456, l: UTILE, h: 60,
    lignes: 'Place à vos questions.',
    taille: 30, couleur: 'C9D8EA',
  });

  d.image({ x: LARGEUR - MARGE - 240, y: 600, l: 240, h: 112, fichier: RAP('logo-ecoles360-fonce') });

  d.texte({
    x: MARGE, y: 640, l: 700, h: 80,
    lignes: [
      { texte: 'Youssef AMEZIANE', gras: true, taille: 22, couleur: C.blanc },
      { texte: 'Stage d’application · ENSA de Fès · J2HB', taille: T.petit, couleur: C.faible, avant: 6 },
    ],
    taille: T.petit,
  });
}

// ---------------------------------------------------------------------------

// `--sans-animations` produit un second fichier, sous un autre nom : il sert
// de filet si la salle de soutenance tourne sur une version de PowerPoint qui
// refuse les chronologies d'apparition.
const sansAnimations = process.argv.includes('--sans-animations');
const sortie = path.join(
  racine,
  sansAnimations ? 'Soutenance-ecoles360-sans-animations.pptx' : 'Soutenance-ecoles360.pptx',
);
const resultat = presentation.ecrire(sortie, { animations: !sansAnimations });

console.log(
  `${resultat.diapositives} diapositives · ${resultat.images} images · ` +
  `${Math.round(resultat.octets / 1024 / 1024 * 10) / 10} Mo\n${sortie}`,
);

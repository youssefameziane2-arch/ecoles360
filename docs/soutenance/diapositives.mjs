/**
 * La présentation de soutenance : son contenu et son discours.
 *
 * Le moteur (construire.mjs) ne connaît que des formes et du texte. Ce fichier
 * porte les décisions de mise en page, l'intégralité du propos, et le discours
 * minuté qui l'accompagne.
 *
 * CALIBRÉE POUR VINGT MINUTES. Le discours de chaque diapositive est écrit
 * puis chronométré à cent soixante mots par minute ; le total est affiché à la
 * construction. Une diapositive de plus se paie sur le temps de parole des
 * autres, et c'est pour cela que les écrans d'interface sont réunis plutôt que
 * déroulés un par un — la démonstration les montre mieux qu'une capture.
 *
 * LA PALETTE EST CELLE DU PRODUIT, pas une palette de circonstance : les
 * couleurs projetées sont celles du système de design et celles des captures.
 *
 * Usage : node docs/soutenance/diapositives.mjs
 *         node docs/soutenance/diapositives.mjs --sans-animations
 */
import fs from 'node:fs';
import path from 'node:path';
import { Presentation, LARGEUR, HAUTEUR, rapport } from './construire.mjs';
import { ecrireDiscours } from './discours-pdf.mjs';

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

const T = { oeil: 16, titre: 40, sousTitre: 21, corps: 20, petit: 17, mini: 15 };

const MARGE = 90;
const UTILE = LARGEUR - 2 * MARGE;
const BAS = 742;

const racine = import.meta.dirname;
const FIG = (nom) => path.join(racine, 'figures', `${nom}.png`);
const RAP = (nom) => path.join(racine, '..', 'rapport-pfa', 'figures', `${nom}.png`);

/** Les cibles des liens cliquables posés sur les diapositives. */
const LIENS = {
  autoecoles: 'https://autoecoles.ma',
  benchmark: 'livrables/benchmark.html',
  maquettes: 'livrables/maquettes.html',
  fondation: 'livrables/fondation-visuelle.html',
  systeme: 'livrables/design-system.html',
  site: 'http://localhost:5173',
};

/**
 * Les comptes du jeu de démonstration, un par rôle.
 *
 * LE MOT DE PASSE N'EST PAS SUR LA DIAPOSITIVE, IL EST DANS LES NOTES. Un
 * mot de passe projeté sur un écran de soutenance se retrouve dans les photos
 * de la salle ; celui-ci n'ouvre qu'un jeu de données de développement, mais
 * l'habitude de le montrer, elle, se prend.
 */
const COMPTES = [
  ['Parent', 'Aucun compte', 'Tout le parcours public se fait sans inscription', C.gris],
  ['Établissement', 'contact@almassira.ma', 'Lycée Al Massira — propose, sans publier', C.navy],
  ['Secrétariat', 'sara.s@ecoles360.com', 'Sara Idrissi — permissions déléguées sur tout le site', C.navyMoyen],
  ['Commercial', 'younes.c@ecoles360.com', 'Younes Chraibi — portefeuille et relances', C.navyClair],
  ['Administration', 'direction@ecoles360.com', 'Direction — publie, facture, audite', C.rouge],
];

const presentation = new Presentation({
  titre: 'Soutenance · ecoles360.com',
  auteur: 'Youssef AMEZIANE',
});

let section = '';
const discours = [];

/**
 * Le discours d'une diapositive : dans les notes, et dans le document remis.
 *
 * `aparte` est un rappel pour le présentateur, pas une phrase à prononcer : il
 * apparaît à part, et n'entre pas dans le calcul du temps de parole.
 */
function parler(d, texte, aparte) {
  const propre = texte.trim().replace(/\s+/g, ' ');
  d.notes(aparte ? `${propre}\n\n[ ${aparte} ]` : propre);
  discours.push({
    numero: presentation.diapositives.length,
    section,
    titre: d.titreInterne,
    texte: propre,
    aparte,
  });
  return d;
}

// ---------------------------------------------------------------------------
//  Motifs de mise en page
// ---------------------------------------------------------------------------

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
      lignes: sous, taille: T.sousTitre, couleur: C.gris, interligne: 1.3, anime: false,
    });
    bas = 190;
  }

  d.forme({ x: MARGE, y: bas + 14, l: 96, h: 4, fond: C.rouge, anime: false });
  pied(d);
  d.depart = bas + 46;
  return d;
}

function pied(d) {
  const numero = presentation.diapositives.length;
  d.texte({
    x: MARGE, y: BAS + 18, l: 600, h: 20,
    lignes: `ecoles360.com${section ? `  ·  ${section}` : ''}`,
    taille: 13, couleur: C.faible, anime: false,
  });
  d.texte({
    x: LARGEUR - MARGE - 120, y: BAS + 18, l: 120, h: 20,
    lignes: String(numero), taille: 13, couleur: C.faible, aligne: 'r', anime: false,
  });
}

function separateur({ numero, titre, points }) {
  section = `${numero} · ${titre}`;
  const d = presentation.diapositive({
    fond: { de: C.navy, vers: C.navyFonce, angle: 2700000 },
    nom: titre, transition: 'push',
  });

  d.forme({ x: 0, y: 0, l: 10, h: HAUTEUR, fond: C.rouge, anime: false });
  d.texte({ x: MARGE + 20, y: 190, l: 400, h: 190, lignes: numero, taille: 150, gras: true, couleur: C.rouge, interligne: 1 });
  d.texte({ x: MARGE + 20, y: 372, l: 900, h: 90, lignes: titre, taille: 52, gras: true, couleur: C.blanc, interligne: 1.1 });
  d.forme({ x: MARGE + 20, y: 486, l: 120, h: 4, fond: C.rouge });
  d.texte({
    x: MARGE + 20, y: 520, l: 900, h: 180,
    lignes: points.map((p) => ({ texte: p, puce: true, couleurPuce: C.rouge, avant: 8 })),
    taille: T.corps, couleur: 'C9D8EA', interligne: 1.35,
  });

  return d;
}

function carte(d, { x, y, l, h, titre, texte, accent = C.navy, fond = C.blanc, trait = C.filet, tailleTitre = 22, vers }) {
  d.forme({ x, y, l, h, geom: 'roundRect', rayon: 14, fond, trait: { couleur: trait, epaisseur: 1.2 }, vers });
  d.forme({ x, y, l: 5, h, geom: 'rect', fond: accent, anime: false });

  if (titre) {
    d.texte({
      x: x + 26, y: y + 20, l: l - 48, h: 30,
      lignes: titre, taille: tailleTitre, gras: true, couleur: C.navy, interligne: 1.15, anime: false,
    });
  }
  if (texte) {
    d.texte({
      x: x + 26, y: y + (titre ? 58 : 22), l: l - 48, h: h - (titre ? 76 : 40),
      lignes: texte, taille: T.petit, couleur: C.corps, interligne: 1.4, anime: false,
    });
  }
}

/** Bouton cliquable : la cible s'ouvre pendant la soutenance. */
function bouton(d, { x, y, l = 300, h = 58, libelle, sous, vers, accent = C.rouge }) {
  d.forme({ x, y, l, h, geom: 'roundRect', rayon: 10, fond: accent, vers, ombre: true });
  d.texte({
    x: x + 20, y: y + (sous ? 10 : 17), l: l - 40, h: 28,
    lignes: libelle, taille: 19, gras: true, couleur: C.blanc, anime: false, vers,
  });
  if (sous) {
    d.texte({
      x: x + 20, y: y + 34, l: l - 40, h: 20,
      lignes: sous, taille: 13, couleur: 'F6C9CD', anime: false, vers,
    });
  }
}

/** Une image centrée, à son rapport naturel : aucune déformation possible. */
function visuel(d, fichier, { haut = d.depart, bas = BAS, large = UTILE, cadre = false } = {}) {
  const ratio = rapport(fichier);
  const dispo = bas - haut;
  let l = large;
  let h = l / ratio;
  if (h > dispo) { h = dispo; l = h * ratio; }

  d.image({
    x: (LARGEUR - l) / 2, y: haut + (dispo - h) / 2,
    l, h, fichier, trait: cadre ? { couleur: C.filet, epaisseur: 1 } : undefined,
  });
}

/** Plusieurs captures en ligne, toutes à leur rapport naturel. */
function galerie(d, fichiers, { y, hauteur, legendes = [] }) {
  const espace = 24;
  const largeurs = fichiers.map((f) => hauteur * rapport(f));
  const total = largeurs.reduce((s, l) => s + l, 0) + espace * (fichiers.length - 1);
  let x = (LARGEUR - total) / 2;

  fichiers.forEach((fichier, i) => {
    d.image({ x, y, l: largeurs[i], h: hauteur, fichier, trait: { couleur: C.filet, epaisseur: 1 } });
    if (legendes[i]) {
      d.texte({
        x, y: y + hauteur + 12, l: largeurs[i], h: 44,
        lignes: legendes[i], taille: T.mini, couleur: C.gris, aligne: 'ctr', interligne: 1.3, anime: false,
      });
    }
    x += largeurs[i] + espace;
  });
}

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
        interligne: 1.2, anime: false,
      });
      dx += largeurs[i];
    });
  });
}

function puces(d, { x, y, l, h, items, taille = T.corps, couleur = C.corps, interligne = 1.4, avant = 12 }) {
  d.texte({
    x, y, l, h,
    lignes: items.map((item) => ({
      texte: typeof item === 'string' ? item : item.texte,
      puce: true, couleurPuce: C.rouge, avant,
    })),
    taille, couleur, interligne,
  });
}

function encadre(d, { y, texte, accent = C.navy, fond = C.navyTeinte, hauteur = 92 }) {
  d.forme({ x: MARGE, y, l: UTILE, h: hauteur, geom: 'roundRect', rayon: 12, fond, trait: { couleur: accent, epaisseur: 1.2 } });
  d.texte({
    x: MARGE + 28, y: y + 20, l: UTILE - 56, h: hauteur - 36,
    lignes: texte, taille: T.petit, couleur: accent, interligne: 1.4, anime: false,
  });
}

/** Pastille « cliquable », posée sur une image ou une carte. */
function pastilleLien(d, { x, y, libelle, vers, l = 300 }) {
  d.forme({ x, y, l, h: 40, geom: 'roundRect', rayon: 8, fond: C.rouge, vers });
  d.texte({
    x: x + 16, y: y + 11, l: l - 32, h: 22,
    lignes: `▸  ${libelle}`, taille: 15, gras: true, couleur: C.blanc, anime: false, vers,
  });
}

// ===========================================================================
//  OUVERTURE
// ===========================================================================

{
  const d = presentation.diapositive({ fond: C.blanc, nom: 'Page de titre' });

  const hBandeau = UTILE / rapport(RAP('bandeau-ensaf'));
  d.image({ x: MARGE, y: 42, l: UTILE, h: hBandeau, fichier: RAP('bandeau-ensaf'), anime: false });
  d.forme({ x: MARGE, y: 42 + hBandeau + 8, l: UTILE, h: 2, fond: C.navy, anime: false });

  d.texte({
    x: MARGE, y: 176, l: UTILE, h: 30,
    lignes: 'Soutenance de stage d’application · 2ᵉ année · Filière GSCSI',
    taille: T.oeil, gras: true, couleur: C.rouge, espacement: 2.2, aligne: 'ctr', majuscules: true,
  });

  d.texte({
    x: MARGE, y: 224, l: UTILE, h: 150,
    lignes: [
      { texte: 'Conception et développement d’un annuaire digital' },
      { texte: 'des établissements scolaires privés', avant: 6 },
    ],
    taille: 46, gras: true, couleur: C.navy, aligne: 'ctr', interligne: 1.12,
  });

  d.texte({ x: MARGE, y: 352, l: UTILE, h: 40, lignes: 'ecoles360.com', taille: 28, italique: true, couleur: C.rouge, aligne: 'ctr' });
  d.forme({ x: LARGEUR / 2 - 60, y: 404, l: 120, h: 3, fond: C.filet });
  d.texte({
    x: MARGE, y: 428, l: UTILE, h: 30,
    lignes: 'Stage réalisé au sein de la société J2HB, à Fès · du 15 juin au 15 septembre',
    taille: T.corps, couleur: C.gris, aligne: 'ctr',
  });

  const hLogo = 220 / rapport(RAP('logo-ecoles360'));
  d.image({ x: LARGEUR / 2 - 260, y: 476, l: 220, h: hLogo, fichier: RAP('logo-ecoles360') });
  d.image({ x: LARGEUR / 2 + 40, y: 476, l: 220, h: 220 / rapport(RAP('logo-j2hb')), fichier: RAP('logo-j2hb') });

  const colonne = (x, titre, lignes, accent) => {
    d.forme({ x, y: 612, l: 380, h: 112, geom: 'roundRect', rayon: 12, fond: C.fond });
    d.forme({ x, y: 612, l: 380, h: 4, geom: 'rect', fond: accent, anime: false });
    d.texte({ x: x + 24, y: 630, l: 332, h: 20, lignes: titre, taille: 13, gras: true, couleur: C.rouge, espacement: 1.6, majuscules: true, anime: false });
    d.texte({ x: x + 24, y: 656, l: 332, h: 62, lignes, taille: T.petit, couleur: C.navy, interligne: 1.35, anime: false });
  };

  colonne(MARGE, 'Réalisé par', [{ texte: 'M. Youssef AMEZIANE', gras: true }, 'Élève ingénieur — GSCSI'], C.rouge);
  colonne(MARGE + 440, 'Encadrement', [
    { texte: 'M. Mohammed MOUTAIB', gras: true, taille: 15 },
    { texte: 'Encadrant ENSAF', taille: 13, couleur: C.gris },
    { texte: 'M. Jalal EL AMRANI', gras: true, taille: 15 },
    { texte: 'Encadrant société, J2HB', taille: 13, couleur: C.gris },
  ], C.navy);
  colonne(MARGE + 880, 'Membre du jury', [{ texte: 'M. Zakariae ELOUAZZANI', gras: true }], C.navyClair);

  parler(d, `
    Bonjour. Je m'appelle Youssef AMEZIANE, je suis élève ingénieur en deuxième année,
    filière Génie des Systèmes Communicants et Sécurité Informatique.
    J'ai effectué mon stage d'application de trois mois dans la société J2HB, à Fès,
    du 15 juin au 15 septembre. Mon sujet : concevoir et développer un annuaire
    digital des établissements scolaires privés au Maroc, le site ecoles360.com.
    Je remercie monsieur MOUTAIB, mon encadrant à l'école, monsieur EL AMRANI,
    mon encadrant en entreprise, et monsieur ELOUAZZANI d'avoir accepté d'évaluer
    ce travail.
  `);
}

{
  const d = page({
    oeil: 'Déroulement',
    titre: 'Plan de la présentation',
    sous: 'Cinq parties, qui suivent l’ordre dans lequel les questions se sont posées pendant le stage.',
  });

  const parties = [
    ['01', 'Contexte et organisme', 'La société d’accueil, le modèle qu’elle exploite déjà, le marché visé et la mission confiée.'],
    ['02', 'Analyse des besoins', 'La problématique, les cinq acteurs et les vingt-sept règles de gestion.'],
    ['03', 'Conception', 'Étude de l’existant, Merise, UML, maquettes, identité de marque, architecture et sécurité.'],
    ['04', 'Développement et démonstration', 'Les interfaces, la gestion de la relation client, et une démonstration du site.'],
    ['05', 'Tests, déploiement et bilan', 'La campagne de vérification, la mise en production, l’avancement et les perspectives.'],
  ];

  parties.forEach(([numero, titre, texte], i) => {
    const y = d.depart + i * 100;
    d.forme({ x: MARGE, y, l: 76, h: 76, geom: 'roundRect', rayon: 14, fond: i === 0 ? C.rouge : C.navy });
    d.texte({ x: MARGE, y: y + 20, l: 76, h: 40, lignes: numero, taille: 30, gras: true, couleur: C.blanc, aligne: 'ctr', anime: false });
    d.texte({ x: MARGE + 104, y: y + 6, l: UTILE - 104, h: 32, lignes: titre, taille: 26, gras: true, couleur: C.navy, anime: false });
    d.texte({ x: MARGE + 104, y: y + 42, l: UTILE - 104, h: 46, lignes: texte, taille: T.petit, couleur: C.gris, interligne: 1.35, anime: false });
  });

  parler(d, `
    Ma présentation suit cinq parties. D'abord le contexte : l'entreprise qui m'a accueilli,
    le modèle qu'elle exploite déjà, et le marché visé. Ensuite l'analyse des besoins :
    la problématique, les acteurs, et les règles de gestion du produit.
    La troisième partie porte sur la conception : l'étude de l'existant, la modélisation
    des données et des comportements, les maquettes et l'architecture.
    La quatrième montre ce qui a été développé, avec une démonstration du site.
    Et je terminerai par les tests, le déploiement et le bilan.
  `);
}

// ===========================================================================
//  01 · CONTEXTE ET ORGANISME
// ===========================================================================

parler(separateur({
  numero: '01',
  titre: 'Contexte et organisme d’accueil',
  points: [
    'La société J2HB et le modèle qu’elle exploite déjà',
    'Le marché de l’enseignement privé au Maroc',
    'La mission confiée et son déroulement',
  ],
}), `
  Première partie : le contexte. Je vais vous présenter l'entreprise,
  le modèle économique qu'elle fait déjà fonctionner sur un autre secteur,
  le marché que nous visons, et ce qu'on m'a demandé de faire.
`);

{
  const d = page({
    titre: 'J2HB et le modèle qu’elle exploite déjà',
    sous: 'Le projet ne part pas d’une page blanche : il prolonge une gamme de produits en service.',
  });

  const faits = [
    ['2003', 'Création de la société', 'Elle s’est d’abord construite sur la fourniture et l’équipement des écoles de conduite.'],
    ['Logiciels', 'Le métier d’aujourd’hui', 'Un logiciel de gestion pour les auto-écoles, une application de préparation au code, et des services électroniques.'],
    ['Annuaire', 'Le modèle de départ', 'autoecoles.ma référence les auto-écoles du pays. Gratuit pour le public, payant pour les écoles référencées.'],
  ];

  faits.forEach(([titre, sous, texte], i) => {
    const x = MARGE + i * 428;
    d.forme({ x, y: d.depart, l: 404, h: 230, geom: 'roundRect', rayon: 14, fond: C.fond });
    d.texte({ x: x + 26, y: d.depart + 24, l: 352, h: 44, lignes: titre, taille: 32, gras: true, couleur: C.navy, anime: false });
    d.texte({ x: x + 26, y: d.depart + 72, l: 352, h: 22, lignes: sous, taille: 13, gras: true, couleur: C.rouge, espacement: 1.4, majuscules: true, anime: false });
    d.texte({ x: x + 26, y: d.depart + 106, l: 352, h: 110, lignes: texte, taille: T.petit, couleur: C.corps, interligne: 1.4, anime: false });
  });

  carte(d, {
    x: MARGE, y: d.depart + 258, l: 820, h: 148,
    titre: 'Ce que ce modèle a prouvé',
    texte: 'Un annuaire public et gratuit capte une audience de particuliers en recherche. Cette audience se vend ensuite aux professionnels référencés, sous forme de visibilité. Mon sujet consiste à transposer ce modèle vers l’enseignement privé — un secteur dont les objets métier sont beaucoup plus riches.',
    accent: C.rouge,
  });

  bouton(d, {
    x: MARGE + 860, y: d.depart + 290, l: 400, h: 84,
    libelle: 'Ouvrir autoecoles.ma',
    sous: 'L’annuaire déjà en production, à voir en direct',
    vers: LIENS.autoecoles,
  });

  parler(d, `
    J2HB est une société de Fès, créée en 2003. Elle a commencé par équiper les
    auto-écoles, puis elle est devenue éditeur de logiciels pour le même secteur :
    un logiciel de gestion, une application pour le code de la route, et surtout
    un annuaire public, autoecoles.ma, que je peux vous montrer en direct.
    Cet annuaire a prouvé une chose : un site gratuit pour le grand public attire
    des gens qui cherchent, et cette audience se vend ensuite aux professionnels.
    Mon stage consiste à transposer ce modèle vers les écoles privées.
  `);
}

{
  const d = page({
    titre: 'Transposer un modèle, ce n’est pas le copier',
    sous: 'Les objets métier de l’enseignement privé sont bien plus riches que ceux d’une auto-école.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Notion', part: 20 },
      { titre: 'autoecoles.ma', part: 28 },
      { titre: 'ecoles360.com', part: 52 },
    ],
    lignes: [
      ['Entité référencée', 'Une auto-école, un métier unique', 'Un établissement qui peut couvrir sept types, de la crèche au centre de formation, et plusieurs cycles à la fois'],
      ['Recherche', 'Par ville', 'Par ville, quartier, type, filière, langues, activités et budget annuel'],
      ['Contact', 'Appel téléphonique', 'Appel, messagerie instantanée, ou formulaire soumis à consentement'],
      ['Avis', 'Avis de candidats', 'Avis modérés avant publication, droit de réponse de l’école, note recalculée à la décision'],
      ['Revenus', 'Visibilité payante', 'Abonnement, paiement à la vue, mise en avant sponsorisée, et commissions des commerciaux'],
    ],
    hauteurLigne: 64,
    tailleTexte: T.petit,
  });

  encadre(d, {
    y: d.depart + 376,
    texte: 'Chaque ligne de ce tableau est devenue une décision de modélisation. C’est elle qui explique pourquoi le modèle de données compte trente-trois entités, là où un annuaire d’auto-écoles en demande beaucoup moins.',
    hauteur: 76,
  });

  parler(d, `
    Transposer n'est pas copier. Une auto-école, c'est un seul métier.
    Une école privée peut couvrir sept types différents, de la crèche au centre
    de formation, et plusieurs cycles en même temps. La recherche ne se fait plus
    seulement par ville, mais aussi par quartier, par filière, par langue et par budget.
    Les avis doivent être modérés avant publication, et l'école a un droit de réponse.
    Enfin, il y a quatre façons de gagner de l'argent au lieu d'une seule.
    Chaque ligne de ce tableau est devenue une décision de modélisation.
  `);
}

{
  const d = page({
    titre: 'Un marché massif, et peu lisible pour les familles',
    sous: 'Chiffres relevés dans le dossier d’analyse concurrentielle remis au client en première phase.',
  });
  visuel(d, FIG('marche'), { haut: d.depart - 6 });

  parler(d, `
    Le marché est important. Un million deux cent soixante mille élèves sont inscrits
    dans le privé, sur huit millions deux cent mille élèves au total. Le nombre
    d'établissements privés a presque doublé en dix ans, pour un chiffre d'affaires
    d'environ vingt milliards de dirhams. Et soixante pour cent se concentrent sur
    trois régions seulement. Mais regardez les frais : de dix mille à deux cent mille
    dirhams par an. Ils augmentent à chaque rentrée, sans aucune grille publique
    qui permette de comparer. C'est exactement là que se situe le besoin des familles.
  `);
}

{
  const d = page({
    titre: 'La mission, et comment elle s’est déroulée',
    sous: 'Le périmètre couvre le cycle de vie complet de l’application, et non sa seule programmation.',
  });

  const volets = [
    ['Concevoir', 'Étudier l’existant, modéliser les données et les comportements, maquetter, créer l’identité de marque.'],
    ['Développer', 'L’interface publique, les trois espaces connectés, l’interface de programmation et la base de données.'],
    ['Vérifier', 'Une campagne de tests automatisés rejouée à chaque modification, et la recette manuelle.'],
    ['Mettre en service', 'Préparer l’installation sur un serveur, et réunir les éléments de la déclaration des données personnelles.'],
  ];

  volets.forEach(([titre, texte], i) => {
    const x = MARGE + i * 320;
    d.forme({ x, y: d.depart, l: 296, h: 206, geom: 'roundRect', rayon: 14, fond: C.blanc, trait: { couleur: C.filet, epaisseur: 1.2 } });
    d.forme({ x, y: d.depart, l: 296, h: 6, geom: 'rect', fond: [C.navy, C.navyMoyen, C.navyClair, C.rouge][i], anime: false });
    d.texte({ x: x + 24, y: d.depart + 28, l: 248, h: 30, lignes: `0${i + 1}`, taille: 15, gras: true, couleur: C.rouge, espacement: 1.6, anime: false });
    d.texte({ x: x + 24, y: d.depart + 54, l: 248, h: 34, lignes: titre, taille: 25, gras: true, couleur: C.navy, anime: false });
    d.texte({ x: x + 24, y: d.depart + 96, l: 248, h: 100, lignes: texte, taille: T.mini, couleur: C.corps, interligne: 1.45, anime: false });
  });

  visuel(d, FIG('calendrier'), { haut: d.depart + 226, bas: BAS });

  parler(d, `
    Ma mission couvrait tout le cycle de vie de l'application, pas seulement
    la programmation : concevoir, développer, vérifier, et préparer la mise en service.
    Le travail s'est déroulé en quatre phases sur trois mois, comme vous le voyez
    en bas de la diapositive. Ces phases se recouvrent, parce que plusieurs règles
    métier n'ont été décidées qu'au moment où on a vu un écran fonctionner.
    Une contrainte a tenu tout le stage : les règles viennent du client.
    Inventer une règle qui manque, c'est créer un défaut qu'on ne découvre
    qu'à la recette — c'est-à-dire au moment le plus cher.
  `);
}

// ===========================================================================
//  02 · ANALYSE DES BESOINS
// ===========================================================================

parler(separateur({
  numero: '02',
  titre: 'Problématique et analyse des besoins',
  points: [
    'La tension entre un parcours public immédiat et des processus internes nombreux',
    'Cinq acteurs, cinq périmètres distincts',
    'Vingt-sept règles de gestion opposables',
  ],
}), `
  Deuxième partie : l'analyse des besoins. Je vais poser la problématique,
  présenter les cinq acteurs de la plateforme, et expliquer ce que sont
  les règles de gestion et pourquoi elles comptent autant.
`);

{
  const d = presentation.diapositive({ fond: { de: C.navy, vers: C.navyFonce, angle: 2700000 }, nom: 'Problématique' });

  d.texte({ x: MARGE, y: 96, l: UTILE, h: 30, lignes: 'Problématique', taille: T.oeil, gras: true, couleur: C.rouge, espacement: 2.4, majuscules: true });
  d.texte({
    x: MARGE, y: 156, l: UTILE, h: 240,
    lignes: 'Comment concevoir une plateforme dont la face publique reste immédiate et gratuite, alors que sa face interne doit outiller des processus métier nombreux, séparer les responsabilités de quatre rôles, et garder la trace de chaque décision ?',
    taille: 36, gras: true, couleur: C.blanc, interligne: 1.3,
  });

  const colonnes = [
    ['Ce que voit le public', 'Une famille compare, puis appelle. Pas de compte à créer, pas de frais, pas d’étape superflue. Si ce parcours s’alourdit, l’annuaire perd sa raison d’être.'],
    ['Ce qui l’alimente', 'Une chaîne commerciale, une facturation, une modération, une délégation de permissions et un journal d’audit. Rien de tout cela ne doit transparaître côté public.'],
  ];

  colonnes.forEach(([titre, texte], i) => {
    const x = MARGE + i * 650;
    d.forme({ x, y: 452, l: 610, h: 188, geom: 'roundRect', rayon: 14, fond: '1B2F4E' });
    d.forme({ x, y: 452, l: 5, h: 188, geom: 'rect', fond: i === 0 ? C.rouge : C.navyClair, anime: false });
    d.texte({ x: x + 26, y: 476, l: 558, h: 30, lignes: titre, taille: 23, gras: true, couleur: C.blanc, anime: false });
    d.texte({ x: x + 26, y: 516, l: 558, h: 110, lignes: texte, taille: T.petit, couleur: 'C9D8EA', interligne: 1.45, anime: false });
  });

  d.texte({ x: MARGE, y: 668, l: UTILE, h: 44, lignes: 'Deux exigences opposées, portées par un seul produit.', taille: T.corps, italique: true, couleur: C.faible, aligne: 'ctr' });
  pied(d);

  parler(d, `
    Voici la problématique. D'un côté, la face publique doit rester simple :
    une famille compare, puis elle appelle. Pas de compte à créer, pas de frais.
    Si ce parcours s'alourdit, l'annuaire perd sa raison d'être.
    De l'autre côté, ce parcours est alimenté par des processus internes lourds :
    une chaîne commerciale, une facturation, une modération, des permissions
    qu'on accorde et qu'on retire, et un journal qui garde la trace de tout.
    Toute la difficulté est là : deux exigences opposées, dans un seul produit.
  `);
}

{
  const d = page({
    titre: 'Cinq acteurs, cinq périmètres',
    sous: 'Ce qu’un rôle ne peut pas faire compte autant que ce qu’il peut faire.',
  });
  visuel(d, FIG('acteurs'), { haut: d.depart + 10 });

  parler(d, `
    La plateforme compte cinq acteurs. Le parent n'a pas de compte : il cherche,
    il compare, il contacte et il peut déposer un avis. L'établissement a un espace
    où il propose des modifications de sa fiche, mais il ne publie rien lui-même.
    Le secrétariat, c'est le personnel du site : il traite les fiches, les demandes
    et les avis sur tout le catalogue, dans la limite des permissions qu'on lui donne.
    Le commercial suit ses prospects et ses relances. Et l'administration publie,
    facture, gère les comptes et consulte le journal. Chaque rôle a une limite stricte.
  `);
}

{
  const d = page({
    titre: 'Diagramme de cas d’utilisation',
    sous: 'Ce que chaque acteur peut déclencher, et la frontière du système.',
  });
  visuel(d, FIG('cas-utilisation'), { haut: d.depart - 10, bas: BAS + 10 });

  parler(d, `
    Ce diagramme de cas d'utilisation résume la même chose, en notation UML.
    À gauche, les deux acteurs qui créent du contenu : le parent et l'établissement.
    À droite, les trois rôles internes. Au centre, la frontière du système,
    avec seize cas d'utilisation. Vous voyez qu'aucun acteur ne touche à tout,
    et que les cas de gauche et de droite ne se recouvrent presque pas.
    C'est cette séparation qui a guidé toute la suite de la conception.
  `);
}

{
  const d = page({
    titre: 'Vingt-sept règles de gestion',
    sous: 'Ce ne sont pas des préférences de développement : ce sont les engagements du produit.',
  });

  tableau(d, {
    x: MARGE, y: d.depart, l: UTILE,
    colonnes: [
      { titre: 'Règle', part: 10 },
      { titre: 'Ce qu’elle impose', part: 56 },
      { titre: 'Ce qui se passerait sans elle', part: 34 },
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

  parler(d, `
    Le produit repose sur vingt-sept règles de gestion. En voici huit, les plus
    structurantes. Je n'en commente que deux. La règle trois : une fiche qui n'est
    pas validée répond « introuvable », jamais « interdit ». Parce que refuser en
    disant qu'elle existe, c'est déjà donner une information. La règle quatorze :
    pas de publication tant que l'abonnement n'est pas encaissé. Sinon on rend
    le service avant d'être payé. La colonne de droite dit, pour chaque règle,
    ce qui se passerait si elle n'existait pas. C'est ça qui les justifie.
  `);
}

// ===========================================================================
//  03 · CONCEPTION
// ===========================================================================

parler(separateur({
  numero: '03',
  titre: 'Conception de la solution',
  points: [
    'Quatre livrables remis au client, consultables pendant la soutenance',
    'Modélisation des données en Merise, des comportements en UML',
    'Identité de marque, système de design et architecture technique',
  ],
}), `
  Troisième partie : la conception. C'est la phase la plus longue du stage.
  Elle a produit quatre livrables que je peux ouvrir devant vous,
  la modélisation des données et des comportements, et les choix d'architecture.
`);

{
  const d = page({
    titre: 'Quatre livrables, consultables maintenant',
    sous: 'Chaque bouton ouvre le document complet remis au client.',
  });

  const livrables = [
    ['Benchmark concurrentiel', 'Une lecture sourcée, datée et chiffrée du paysage : taille du marché, acteurs actifs, modèles économiques, et l’espace que personne n’occupe.', LIENS.benchmark, C.rouge],
    ['Maquettes fonctionnelles', 'Vingt et un écrans en fil de fer, strictement en noir et blanc, déclinés en version large et en version téléphone.', LIENS.maquettes, C.navy],
    ['Fondation visuelle', 'Chaque décision de couleur et de caractère justifiée, avec ses contrastes vérifiés et le territoire de marque à fuir.', LIENS.fondation, C.navyMoyen],
    ['Système de design', 'Quarante-quatre composants réutilisables, une échelle typographique fermée, et quatre jeux d’écrans, un par espace.', LIENS.systeme, C.navyClair],
  ];

  livrables.forEach(([titre, texte, lien, accent], i) => {
    const x = MARGE + (i % 2) * 650;
    const y = d.depart + Math.floor(i / 2) * 212;
    carte(d, { x, y, l: 610, h: 134, titre, texte, accent, vers: lien, tailleTitre: 21 });
    pastilleLien(d, { x: x + 26, y: y + 146, libelle: 'Ouvrir le livrable', vers: lien, l: 260 });
  });

  parler(d, `
    La conception a produit quatre livrables, que je peux ouvrir devant vous.
    Le benchmark d'abord : une étude du marché avec ses sources. Son résultat
    central est simple : le concurrent le plus abouti référence sept cent
    quatre-vingt-sept écoles, mais seulement trente-sept à Casablanca, alors
    qu'un annuaire généraliste en affiche quatre cent quatre-vingt-trois pour
    la même ville. Et il s'arrête au lycée. Personne ne couvre tout le parcours
    avec des avis vérifiés : c'est notre créneau. Les trois autres livrables
    sont les maquettes, la fondation visuelle et le système de design.
  `);
}

{
  const d = page({
    titre: 'Modélisation des données : le modèle conceptuel',
    sous: 'Méthode Merise. Le modèle complet compte 33 entités ; voici les plus structurantes.',
  });
  visuel(d, FIG('mcd'), { haut: d.depart - 10, bas: BAS + 6 });

  parler(d, `
    J'ai modélisé les données avec la méthode Merise. Au centre, l'établissement,
    puisque tout tourne autour de lui. À gauche la ville où il se situe,
    à droite l'utilisateur qui le possède. En dessous : l'abonnement qu'il souscrit,
    les avis qu'il reçoit, les demandes de contact qui lui sont adressées,
    et les permissions que porte un utilisateur. Les chiffres sur les traits
    sont les cardinalités : « un, un » veut dire qu'un avis porte sur un seul
    établissement. Le modèle complet compte trente-trois entités.
  `);
}

{
  const d = page({
    titre: 'Du conceptuel au relationnel',
    sous: 'Chaque association devient une clé étrangère ; chaque contrainte de lecture devient un index ou une unicité.',
  });
  visuel(d, FIG('relationnel'), { haut: d.depart - 6 });

  parler(d, `
    Le modèle conceptuel se traduit ensuite en tables. Chaque association devient
    une clé étrangère, les traits en pointillés sur ce schéma. Vous remarquerez
    trois colonnes dans la table établissement : sponsorisé, vérifié et premium.
    Ce sont des attributs de plateforme : seule l'administration peut les écrire.
    Et la table journal d'audit, en bas à droite, conserve le rôle de l'acteur
    au moment de l'action — pas son rôle actuel. Un changement de rôle ne doit
    pas réécrire l'histoire.
  `);
}

{
  const d = page({
    titre: 'Diagramme de classes',
    sous: 'Les classes métier et leurs responsabilités, telles qu’elles existent dans l’interface de programmation.',
  });
  visuel(d, FIG('classes'), { haut: d.depart - 6 });

  parler(d, `
    Le diagramme de classes reprend les mêmes objets, mais du côté du code.
    Ce qui m'intéresse ici, ce sont les opérations, en rouge. La classe
    Établissement porte « est publique » et « recalculer la note ».
    La classe Utilisateur porte « peut » et « révoquer les sessions ».
    Autrement dit : les règles vivent dans les objets métier, à un seul endroit.
    Elles ne sont pas réécrites dans chaque écran, ce qui éviterait qu'on en oublie une.
  `);
}

{
  const d = page({
    titre: 'Diagramme de séquence : rechercher, puis contacter',
    sous: 'Le parcours le plus fréquent, et le seul qui compte vraiment : il s’accomplit sans compte et sans frais.',
  });
  visuel(d, FIG('sequence'), { haut: d.depart - 10, bas: BAS + 6 });

  parler(d, `
    Voici le parcours principal, en sept étapes. Le parent choisit un type
    et une ville. L'interface demande les fiches à l'API, qui ne lit que les
    fiches validées. Les résultats remontent, les sponsorisés en tête.
    Le parent ouvre une fiche, clique sur « contacter », coche le consentement,
    et la demande est enregistrée puis envoyée à l'école. Deux points importants,
    en bas : sans consentement, l'étape cinq est refusée. Et une fiche non validée
    répond « introuvable », jamais « interdit ».
  `);
}

{
  const d = page({
    titre: 'Diagramme d’activité : de la demande à la publication',
    sous: 'Trois rôles interviennent, et la publication est conditionnée à l’encaissement.',
  });
  visuel(d, FIG('activite'), { haut: d.depart - 6 });

  parler(d, `
    Ce diagramme montre comment une école entre dans l'annuaire.
    Elle remplit une demande de référencement, ce qui crée un prospect.
    Un commercial le qualifie et négocie la formule. L'administration émet
    la facture et enregistre l'encaissement. Puis vient le test : l'abonnement
    est-il encaissé ? Si oui, la fiche est publiée. Si non, la validation est
    refusée et la fiche reste privée. C'est la règle quatorze, et elle est
    portée par le serveur, pas par un bouton grisé dans l'interface.
  `);
}

{
  const d = page({
    titre: 'Identité de marque et fondation visuelle',
    sous: 'Choisir une école engage une famille sur plusieurs années : l’identité devait tenir deux registres à la fois.',
  });

  const blocs = [
    ['Le registre de la confiance', 'Un bleu marine, couleur des uniformes et des institutions. Il signe la marque, la navigation, les noms d’établissements et les preuves affichées.'],
    ['Le registre de l’engagement', 'Un rouge, celui du « 360 » du logo, strictement réservé aux actions : rechercher, contacter, s’inscrire. Il ne signifie jamais une erreur.'],
  ];

  blocs.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE, y: d.depart + i * 152, l: 610, h: 134,
      titre, texte, accent: [C.navy, C.rouge][i], tailleTitre: 20,
    });
  });

  carte(d, {
    x: MARGE, y: d.depart + 304, l: 610, h: 134,
    titre: 'Deux rouges, et non un seul',
    texte: 'Le rouge du logo est trop clair pour porter du texte blanc en petite taille. Un second rouge, plus sombre, sert donc aux boutons : son contraste atteint le niveau AA des règles d’accessibilité.',
    accent: C.rougeFonce, tailleTitre: 20,
  });

  //  La palette, montrée par ses couleurs plutôt que par une capture.
  const nuances = [
    ['Marine 700', C.navy, 'Structure, navigation, preuves', C.blanc],
    ['Marine 800', '162A47', 'Panneaux sombres', C.blanc],
    ['Rouge 500', C.rouge, 'Identité, éléments graphiques', C.blanc],
    ['Rouge 600', 'D0253A', 'Boutons et liens — contraste AA', C.blanc],
    ['Vert', C.vert, 'Succès, messagerie, vérifié', C.blanc],
    ['Ambre', C.ambre, 'Attente, étoiles, alertes', C.blanc],
  ];

  nuances.forEach(([nom, couleur, usage, texte], i) => {
    const y = d.depart + i * 74;
    d.forme({ x: MARGE + 700, y, l: 560, h: 62, geom: 'roundRect', rayon: 10, fond: C.fond });
    d.forme({ x: MARGE + 700, y, l: 150, h: 62, geom: 'roundRect', rayon: 10, fond: couleur, anime: false });
    d.texte({ x: MARGE + 716, y: y + 14, l: 124, h: 22, lignes: nom, taille: 15, gras: true, couleur: texte, anime: false });
    d.texte({ x: MARGE + 716, y: y + 36, l: 124, h: 18, lignes: `#${couleur}`, taille: 12, couleur: texte, anime: false });
    d.texte({ x: MARGE + 872, y: y + 22, l: 376, h: 22, lignes: usage, taille: T.petit, couleur: C.corps, anime: false });
  });

  pastilleLien(d, { x: MARGE + 700, y: d.depart + 450, libelle: 'Ouvrir la fondation visuelle', vers: LIENS.fondation, l: 330 });

  parler(d, `
    L'identité tient deux registres. Le bleu marine, c'est la confiance :
    la couleur des uniformes et des institutions. Il porte la marque, la navigation
    et les preuves. Le rouge, c'est l'engagement : il est réservé aux actions,
    chercher, contacter, s'inscrire. Il ne veut jamais dire « erreur ».
    Détail qui compte : il y a deux rouges. Celui du logo est trop clair pour
    porter du texte blanc en petit. J'en ai donc ajouté un plus sombre pour les
    boutons, qui atteint le niveau AA d'accessibilité.
  `);
}

{
  const d = page({
    titre: 'Des maquettes au système de design',
    sous: 'D’abord la structure en noir et blanc, ensuite seulement l’apparence.',
  });

  const etapes = [
    ['21', 'écrans en fil de fer', 'Strictement en noir et blanc, déclinés en version large et en version téléphone. La structure se décide avant l’apparence.', LIENS.maquettes, 'Ouvrir les maquettes', C.navy],
    ['44', 'composants réutilisables', 'Boutons, champs, cartes, badges, filtres, tableaux, états vides. Quatre jeux d’écrans, un par espace de la plateforme.', LIENS.systeme, 'Ouvrir le système de design', C.navyClair],
  ];

  etapes.forEach(([nombre, quoi, texte, lien, libelle, accent], i) => {
    const x = MARGE + i * 650;
    d.forme({ x, y: d.depart, l: 610, h: 290, geom: 'roundRect', rayon: 14, fond: C.blanc, trait: { couleur: C.filet, epaisseur: 1.2 }, vers: lien });
    d.forme({ x, y: d.depart, l: 610, h: 6, geom: 'rect', fond: accent, anime: false });
    d.texte({ x: x + 30, y: d.depart + 36, l: 554, h: 76, lignes: nombre, taille: 64, gras: true, couleur: accent, anime: false });
    d.texte({ x: x + 30, y: d.depart + 116, l: 554, h: 30, lignes: quoi, taille: 23, gras: true, couleur: C.navy, anime: false });
    d.texte({ x: x + 30, y: d.depart + 156, l: 554, h: 86, lignes: texte, taille: T.petit, couleur: C.corps, interligne: 1.4, anime: false });
    pastilleLien(d, { x: x + 30, y: d.depart + 236, libelle, vers: lien, l: 330 });
  });

  encadre(d, {
    y: d.depart + 320,
    texte: [
      { texte: 'Le noir et blanc n’est pas une étape bâclée : ', gras: true },
      { texte: 'il empêche de juger un écran sur son apparence tant que sa structure n’est pas arrêtée. Plusieurs décisions sont nées à ce stade, dont la séparation entre la file des demandes de contact et le suivi commercial, qui occupaient d’abord le même écran.' },
    ],
    hauteur: 84,
  });

  parler(d, `
    J'ai d'abord dessiné vingt et un écrans en fil de fer, en noir et blanc.
    Ce n'est pas une étape bâclée : tant qu'il n'y a pas de couleur, on juge
    la structure et pas l'apparence. Plusieurs décisions sont nées là,
    comme la séparation entre les demandes de contact et le suivi commercial,
    qui étaient au départ sur le même écran. Ensuite seulement vient le système
    de design : quarante-quatre composants réutilisables, qui font que tous
    les écrans se ressemblent sans qu'on ait à y penser.
  `);
}

{
  const d = page({
    titre: 'L’architecture technique',
    sous: 'Une interface sans pouvoir, une interface de programmation qui porte seule les règles.',
  });
  visuel(d, FIG('architecture'), { haut: d.depart - 6 });

  parler(d, `
    L'architecture sépare trois couches. En haut, l'interface web : elle affiche,
    elle saisit, elle ne décide de rien. Au milieu, l'interface de programmation :
    c'est le seul endroit où une décision est prise. Elle porte les vingt-sept règles,
    les sessions, les autorisations et la journalisation. En bas, la base relationnelle
    pour les données durables, et un serveur de sessions pour pouvoir couper
    une session à la seconde. Toute réponse porte la même enveloppe, ce qui évite
    de réinventer le dialogue à chaque écran.
  `);
}

{
  const d = page({
    titre: 'La conception de la sécurité',
    sous: 'Quatre questions posées avant qu’une route protégée ne s’exécute.',
  });
  visuel(d, FIG('controle-acces'), { haut: d.depart - 6 });

  parler(d, `
    La sécurité se résume à quatre questions, posées dans cet ordre avant
    qu'une route protégée ne s'exécute. Qui êtes-vous : le mot de passe n'est
    jamais conservé, seulement une empreinte. Votre session est-elle valable :
    elle vit côté serveur, et une suspension la détruit tout de suite.
    En avez-vous le droit : le rôle d'abord, puis la permission.
    Et enfin : que contient la requête ? Un champ non déclaré fait échouer
    la requête. Le point important est en bas : une interface qui masque
    un bouton ne protège rien. Tout contrôle est porté par le serveur.
  `);
}

// ===========================================================================
//  04 · DÉVELOPPEMENT ET DÉMONSTRATION
// ===========================================================================

parler(separateur({
  numero: '04',
  titre: 'Développement et démonstration',
  points: [
    'Le site public et les trois espaces connectés',
    'La gestion de la relation client, de la prospection à l’encaissement',
    'Une démonstration du site en fonctionnement',
  ],
}), `
  Quatrième partie : ce qui a été développé. Je vais passer vite sur les captures,
  parce que la démonstration qui suit montre tout cela en fonctionnement.
`);

{
  const d = page({
    titre: 'Le site public',
    sous: 'Chercher, comparer, contacter — sans compte et sans frais.',
  });

  galerie(d, [FIG('public-accueil'), FIG('public-resultats'), FIG('public-fiche')], {
    y: d.depart, hauteur: 268,
    legendes: [
      'Accueil : la recherche tient en deux gestes, un type et une ville',
      'Résultats : filtres cumulables, carte synchronisée, sponsorisés en tête',
      'Fiche : la qualité avant le prix, avis modérés, contact permanent',
    ],
  });

  encadre(d, {
    y: d.depart + 378,
    texte: 'Tout le parcours public s’accomplit sans compte et sans frais. C’est une contrainte de conception, pas une facilité : dès qu’on demande une inscription pour voir une information, l’annuaire perd les familles qu’il vise.',
    hauteur: 76,
  });

  parler(d, `
    Le site public, en trois écrans. L'accueil : la recherche tient en deux gestes,
    un type d'établissement et une ville. Les résultats : des cartes qui portent
    exactement ce qui permet de choisir, avec une carte géographique à côté,
    et les fiches sponsorisées en tête sans qu'elles écrasent les autres.
    Et la fiche : les informations pédagogiques passent avant le budget,
    les avis sont modérés et datés, et les boutons de contact restent visibles.
    Tout cela se fait sans compte et sans frais.
  `);
}

{
  const d = page({
    titre: 'Les espaces connectés',
    sous: 'Trois espaces, trois périmètres, une seule interface de programmation derrière.',
  });

  galerie(d, [FIG('espace-tableau-de-bord'), FIG('admin-tableau-de-bord'), FIG('admin-crm')], {
    y: d.depart, hauteur: 268,
    legendes: [
      'Espace établissement : audience, demandes reçues, avis à traiter',
      'Back-office : activité, files à traiter, prospection et facturation',
      'Suivi commercial : le pipeline de prospection et ses six étapes',
    ],
  });

  encadre(d, {
    y: d.depart + 378,
    texte: 'Les dix-sept écrans d’administration partagent la même structure : compteurs de file dans la navigation, boutons d’accès rapide au même endroit, notifications d’alerte, messages d’erreur venus du serveur, et les quatre états d’écran — chargement, liste vide, filtre sans résultat, erreur.',
    hauteur: 90,
  });

  parler(d, `
    Il y a trois espaces connectés. Celui de l'établissement, où l'école voit
    son audience, ses demandes et ses avis — mais où elle propose, sans publier.
    Le back-office d'administration, qui donne l'état du site en un écran.
    Et le suivi commercial. Les dix-sept écrans d'administration partagent
    la même structure : les compteurs dans la navigation, les accès rapides
    au même endroit, et les quatre états d'écran dessinés pour chacun.
    Un back-office se juge au temps qu'il fait perdre.
  `);
}

{
  const d = page({
    titre: 'Le CRM : pourquoi un annuaire en a besoin',
    sous: 'Le site public est gratuit : il ne produit aucun revenu par lui-même.',
  });

  carte(d, {
    x: MARGE, y: d.depart, l: UTILE, h: 130,
    titre: 'Sans chaîne de prospection outillée, le catalogue ne se remplit pas',
    texte: 'Les recettes viennent des établissements qui achètent leur visibilité, et un établissement ne s’inscrit presque jamais spontanément : il est identifié, appelé, relancé, convaincu, puis facturé. La gestion de la relation client est donc l’un des quatre espaces de la plateforme, pas un module annexe.',
    accent: C.rouge,
  });

  visuel(d, FIG('pipeline-crm'), { haut: d.depart + 150, bas: BAS });

  parler(d, `
    J'insiste sur ce point, parce qu'il porte le modèle économique.
    Le site public est gratuit : il ne rapporte rien tout seul. L'argent vient
    des écoles qui achètent leur visibilité. Or une école ne s'inscrit presque
    jamais d'elle-même : il faut l'identifier, l'appeler, la relancer, la convaincre.
    Le CRM n'est donc pas un module en plus : c'est l'un des quatre espaces.
    Un prospect avance en six étapes, de « nouveau » jusqu'à « transformé » ou « perdu ».
    Et l'attribution d'un dossier est un acte d'administration : un commercial
    ne s'attribue pas lui-même la commission qu'il touchera.
  `);
}

{
  const d = page({
    titre: 'Du prospect à la commission',
    sous: 'Trois gestes volontairement distincts, et une commission qui attend son contrôle.',
  });

  visuel(d, FIG('facturation'), { haut: d.depart - 6, bas: BAS - 172 });

  carte(d, {
    x: MARGE, y: BAS - 160, l: 610, h: 152,
    titre: 'Pourquoi trois gestes et non un bouton',
    texte: 'Ouvrir un contrat, émettre une facture et enregistrer l’encaissement sont trois faits différents. Les fondre aurait écrit dans les comptes un règlement qui n’a pas eu lieu.',
    accent: C.navy,
  });

  carte(d, {
    x: MARGE + 650, y: BAS - 160, l: 610, h: 152,
    titre: 'Deux invariants protégés par verrou',
    texte: 'La numérotation des factures doit former une séquence continue, sans trou ni doublon. Le plafond mensuel de vues ne doit jamais être dépassé. Les deux s’obtiennent sous verrou, jamais par une lecture suivie d’une écriture.',
    accent: C.rouge,
  });

  parler(d, `
    Quand un prospect devient client, trois gestes se succèdent, et ils restent
    distincts : ouvrir le contrat, émettre la facture, enregistrer l'encaissement.
    Les fondre en un seul bouton aurait écrit dans les comptes un règlement
    qui n'a pas eu lieu. La commission du commercial suit le même principe :
    elle naît « à valider », passe « validée » après contrôle de la direction,
    et seulement ensuite elle est réglée. Deux points techniques : la numérotation
    des factures et le plafond de vues sont protégés par des verrous,
    parce que deux requêtes simultanées liraient sinon le même compteur.
  `);
}

{
  const d = presentation.diapositive({ fond: { de: C.navy, vers: C.navyFonce, angle: 2700000 }, nom: 'Démonstration' });

  d.forme({ x: 0, y: 0, l: 10, h: HAUTEUR, fond: C.rouge, anime: false });

  d.texte({ x: MARGE, y: 110, l: UTILE, h: 30, lignes: 'Démonstration', taille: T.oeil, gras: true, couleur: C.rouge, espacement: 2.4, majuscules: true });
  d.texte({
    x: MARGE, y: 162, l: UTILE, h: 100,
    lignes: 'Le site en fonctionnement',
    taille: 52, gras: true, couleur: C.blanc,
  });
  d.texte({
    x: MARGE, y: 252, l: 820, h: 90,
    lignes: 'Je vous propose de parcourir le site en direct : la recherche et la fiche, une demande de contact, une modification proposée par l’école puis validée, un prospect qu’on fait avancer, et le journal d’audit.',
    taille: T.corps, couleur: 'C9D8EA', interligne: 1.4,
  });

  bouton(d, {
    x: MARGE + 880, y: 232, l: 380, h: 92,
    libelle: '↗   Ouvrir le site', sous: 'ecoles360.com — serveur de démonstration', vers: LIENS.site,
  });

  d.texte({
    x: MARGE, y: 386, l: UTILE, h: 26,
    lignes: 'Les comptes de démonstration, un par rôle',
    taille: 14, gras: true, couleur: C.rouge, espacement: 1.8, majuscules: true,
  });

  COMPTES.forEach(([role, identifiant, precision, accent], i) => {
    const y = 426 + i * 62;
    d.forme({ x: MARGE, y, l: UTILE, h: 52, geom: 'roundRect', rayon: 10, fond: '1B2F4E' });
    d.forme({ x: MARGE, y, l: 5, h: 52, geom: 'rect', fond: accent, anime: false });
    d.texte({ x: MARGE + 28, y: y + 15, l: 250, h: 26, lignes: role, taille: 19, gras: true, couleur: C.blanc, anime: false });
    d.texte({ x: MARGE + 300, y: y + 16, l: 380, h: 26, lignes: identifiant, taille: 18, couleur: 'FFD2D6', anime: false });
    d.texte({ x: MARGE + 700, y: y + 17, l: 540, h: 26, lignes: precision, taille: T.mini, couleur: '9FB3CC', anime: false });
  });

  pied(d);

  parler(d, `
    Je vous propose maintenant de parcourir le site en direct, plutôt que de
    vous montrer des captures. Je vais suivre six moments : la recherche et
    la fiche d'un établissement, une demande de contact avec le consentement,
    une modification que l'école propose, sa validation par l'administration,
    un prospect que je fais avancer dans le CRM, et enfin le journal d'audit.
    Vous voyez ici les quatre comptes de démonstration, un par rôle.
    Je me connecterai avec chacun pour vous montrer ce qu'il voit, et surtout
    ce qu'il ne voit pas. Le mot de passe est commun au jeu de démonstration.
  `, 'Mot de passe des quatre comptes : motdepasse-de-demonstration — sauf si les variables SEED_*_PASSWORD sont renseignées dans votre fichier d’environnement. Ne pas l’afficher à l’écran.');
}

// ===========================================================================
//  05 · TESTS, DÉPLOIEMENT ET BILAN
// ===========================================================================

parler(separateur({
  numero: '05',
  titre: 'Tests, déploiement et bilan',
  points: [
    'Une campagne de 451 tests jouée contre de véritables services',
    'Intégration continue et mise en production sur serveur privé virtuel',
    'État d’avancement, difficultés et perspectives',
  ],
}), `
  Dernière partie : comment j'ai vérifié que tout cela fonctionne,
  comment le site se déploie, et où en est le projet aujourd'hui.
`);

{
  const d = page({
    titre: 'La campagne de vérification',
    sous: 'Trois partis pris, qui expliquent la forme de la campagne.',
  });
  visuel(d, FIG('tests'), { haut: d.depart - 6 });

  parler(d, `
    J'ai écrit quatre cent cinquante et un tests, répartis en vingt-quatre suites,
    et ils passent tous. Trois choix expliquent leur forme. D'abord, des tests
    d'intégration plutôt qu'unitaires : je démarre l'application entière et je
    l'interroge par de vraies requêtes. Ensuite, contre de vrais services,
    jamais une base allégée : les transactions et les verrous n'existent que
    sur le vrai moteur. Enfin, des invariants plutôt que des valeurs fixes :
    « ce compteur a augmenté d'une unité », plutôt que « ce compteur vaut trois ».
  `);
}

{
  const d = page({
    titre: 'Du poste de travail au serveur',
    sous: 'Le serveur ne compile rien : il désigne une version déjà construite et éprouvée.',
  });
  visuel(d, FIG('livraison'), { haut: d.depart - 6 });

  parler(d, `
    Le déploiement suit quatre étapes. Le code est versionné avec Git,
    une branche par tâche. Chaque proposition déclenche l'intégration continue,
    qui monte une base neuve et joue les quatre cent cinquante et un tests.
    Une version ne part en production que si la totalité des tests est passée.
    Et le serveur ne compile rien : il reçoit une version déjà éprouvée.
    En bas, j'ai séparé ce qui est vérifié
    de ce qui reste à éprouver sur le serveur définitif — je n'en ai pas eu un
    à disposition pendant le stage, et je préfère le dire.
  `);
}

{
  const d = page({
    titre: 'Où en est le projet',
    sous: 'Les écrans partiels ne tiennent pas, pour l’essentiel, à un travail inabouti.',
  });

  visuel(d, FIG('avancement'), { haut: d.depart - 6, bas: BAS - 180 });

  const attentes = [
    ['La place du paiement à la vue', 'La règle de publication exige un abonnement encaissé. Le paiement à la vue s’y substitue-t-il, ou s’y ajoute-t-il ?'],
    ['Les montants des planchers', 'Les planchers de tarification sont en place et bornent la négociation. Leurs montants appartiennent au client.'],
    ['Les mentions légales et le catalogue', 'Raison sociale et identifiant fiscal pour les factures ; fichier de départ des établissements pour la couverture au lancement.'],
  ];

  attentes.forEach(([titre, texte], i) => {
    carte(d, {
      x: MARGE + i * 428, y: BAS - 168, l: 404, h: 160,
      titre, texte, accent: C.ambre, tailleTitre: 18,
    });
  });

  parler(d, `
    Trente-sept écrans sur quarante-cinq sont achevés. La chaîne complète
    fonctionne de bout en bout : on peut démarcher une école, la facturer,
    la publier, et une famille peut la trouver et la contacter.
    Les huit écrans restants ne sont pas un travail inabouti : neuf points
    attendent une décision du client. Par exemple, la place du paiement à la vue
    par rapport à la règle de publication, ou les montants des planchers de
    tarification. Je les ai écrits plutôt que devinés : une règle inventée
    se découvre à la recette, au moment le plus cher.
  `);
}

{
  const d = page({
    titre: 'Difficultés rencontrées et bilan',
    sous: 'Trois difficultés, et ce que chacune m’a appris.',
  });

  const blocs = [
    ['Un modèle corrigé en cours de route', 'Le secrétariat était conçu comme l’employé d’une école. Le client a corrigé : c’est le personnel du site. La conséquence a traversé toutes les couches.', 'Une erreur de modèle coûte d’autant plus cher qu’elle est découverte tard.'],
    ['Une documentation qui se contredit', 'Les livrables et les maquettes divergeaient sur treize points. Chacun a été relevé et soumis au client plutôt que tranché seul.', 'Quand deux sources se contredisent, la bonne réponse n’est pas de choisir, c’est de demander.'],
    ['Douter de son propre code', 'Une erreur intermittente venait de l’environnement de développement, jamais du code. J’ai cherché longtemps au mauvais endroit.', 'Avant de corriger, établir ce qui est vrai, et rendre les erreurs visibles.'],
  ];

  blocs.forEach(([titre, texte, lecon], i) => {
    const x = MARGE + i * 428;
    d.forme({ x, y: d.depart, l: 404, h: 300, geom: 'roundRect', rayon: 14, fond: C.blanc, trait: { couleur: C.filet, epaisseur: 1.2 } });
    d.forme({ x, y: d.depart, l: 404, h: 6, geom: 'rect', fond: [C.rouge, C.navy, C.navyMoyen][i], anime: false });
    d.texte({ x: x + 26, y: d.depart + 28, l: 352, h: 60, lignes: titre, taille: 21, gras: true, couleur: C.navy, interligne: 1.2, anime: false });
    d.texte({ x: x + 26, y: d.depart + 100, l: 352, h: 110, lignes: texte, taille: T.mini, couleur: C.corps, interligne: 1.45, anime: false });
    d.forme({ x: x + 26, y: d.depart + 214, l: 352, h: 70, geom: 'roundRect', rayon: 8, fond: C.fond, anime: false });
    d.texte({ x: x + 42, y: d.depart + 228, l: 320, h: 56, lignes: lecon, taille: 14, italique: true, couleur: C.gris, interligne: 1.35, anime: false });
  });

  encadre(d, {
    y: d.depart + 330,
    texte: [
      { texte: 'Ce stage aura surtout appris la différence entre faire fonctionner un programme et en répondre. ', gras: true },
      { texte: 'Un prototype se juge à ce qu’il montre ; un produit destiné à l’exploitation se juge à ce qu’il refuse, à ce qu’il trace et à ce qu’il laisse vérifier.' },
    ],
    hauteur: 84,
  });

  parler(d, `
    Trois difficultés m'ont marqué. D'abord, un modèle corrigé en cours de route :
    je concevais le secrétariat comme l'employé d'une école, le client a corrigé,
    c'est le personnel du site. La conséquence a traversé toutes les couches.
    Ensuite, une documentation qui se contredisait sur treize points : j'ai tout
    relevé et soumis au client, plutôt que de trancher seul. Enfin, j'ai perdu du
    temps à douter de mon code alors que le problème venait de l'environnement.
    Au fond, ce stage m'a appris la différence entre faire marcher un programme
    et en répondre.
  `);
}

{
  const d = page({
    titre: 'Les perspectives',
    sous: 'Elles prolongent ce travail sans remettre en cause l’architecture retenue.',
  });

  const horizons = [
    ['Court terme', C.rouge, [
      'Clôturer les neuf décisions en attente avec le client',
      'Éprouver le chiffrement et le serveur frontal',
      'Restaurer une sauvegarde pour valider la procédure',
      'Ouvrir le service et alimenter le catalogue',
    ]],
    ['Moyen terme', C.navy, [
      'Mesure de performance sous charge',
      'Revue de sécurité conduite par un tiers',
      'Gestion des contacts côté établissement',
      'Comparateur d’établissements côte à côte',
    ]],
    ['Long terme', C.navyClair, [
      'Rendu côté serveur pour le référencement naturel',
      'Version en écriture de droite à gauche',
      'Historique des frais d’une année sur l’autre',
      'Extension au supérieur et à la formation',
    ]],
  ];

  horizons.forEach(([titre, couleur, items], i) => {
    const x = MARGE + i * 428;
    d.forme({ x, y: d.depart, l: 404, h: 330, geom: 'roundRect', rayon: 14, fond: C.blanc, trait: { couleur: C.filet, epaisseur: 1.2 } });
    d.forme({ x, y: d.depart, l: 404, h: 6, geom: 'rect', fond: couleur, anime: false });
    d.texte({ x: x + 26, y: d.depart + 32, l: 352, h: 34, lignes: titre, taille: 24, gras: true, couleur: C.navy, anime: false });
    puces(d, { x: x + 26, y: d.depart + 80, l: 352, h: 230, items, taille: T.mini, couleur: C.corps, interligne: 1.4, avant: 14 });
  });

  encadre(d, {
    y: d.depart + 358,
    texte: 'La chaîne principale fonctionne de bout en bout. Ce qui reste n’est pas une reprise : c’est la suite.',
    hauteur: 64, accent: C.vertFonce, fond: C.vertTeinte,
  });

  parler(d, `
    Pour finir, les perspectives. À court terme : clôturer les décisions en attente,
    éprouver le chiffrement sur le serveur définitif, tester une restauration
    de sauvegarde, et ouvrir le service. À moyen terme : mesurer les performances
    sous charge, faire passer une revue de sécurité par quelqu'un d'autre que moi,
    et ajouter un comparateur d'établissements. À long terme : le rendu côté serveur
    pour le référencement, et une version en arabe. Rien de tout cela ne remet
    en cause l'architecture : la chaîne principale fonctionne déjà.
  `);
}

{
  const d = presentation.diapositive({ fond: { de: C.navy, vers: C.navyFonce, angle: 2700000 }, nom: 'Merci' });

  d.forme({ x: 0, y: 0, l: 10, h: HAUTEUR, fond: C.rouge, anime: false });

  d.forme({ x: MARGE, y: 268, l: 120, h: 4, fond: C.rouge });
  d.texte({ x: MARGE, y: 322, l: UTILE, h: 120, lignes: 'Merci de votre attention.', taille: 64, gras: true, couleur: C.blanc });
  d.texte({ x: MARGE, y: 430, l: UTILE, h: 60, lignes: 'Place à vos questions.', taille: 32, couleur: 'C9D8EA' });

  d.image({
    x: LARGEUR - MARGE - 240, y: 600, l: 240,
    h: 240 / rapport(RAP('logo-ecoles360-fonce')), fichier: RAP('logo-ecoles360-fonce'),
  });

  d.texte({
    x: MARGE, y: 640, l: 700, h: 80,
    lignes: [
      { texte: 'Youssef AMEZIANE', gras: true, taille: 22, couleur: C.blanc },
      { texte: 'Stage d’application · ENSA de Fès · J2HB', taille: T.petit, couleur: C.faible, avant: 6 },
    ],
    taille: T.petit,
  });

  parler(d, `
    Je vous remercie de votre attention, et je suis à votre disposition
    pour vos questions.
  `);
}

// ---------------------------------------------------------------------------
//  Écriture
// ---------------------------------------------------------------------------

const sansAnimations = process.argv.includes('--sans-animations');
const sortie = path.join(racine, sansAnimations ? 'Soutenance-ecoles360-sans-animations.pptx' : 'Soutenance-ecoles360.pptx');
const resultat = presentation.ecrire(sortie, { animations: !sansAnimations });

/** Cent soixante mots par minute : le débit d'un oral calme. */
const MOTS_PAR_MINUTE = 160;
const mots = discours.reduce((s, d) => s + d.texte.split(/\s+/).length, 0);
const minutes = mots / MOTS_PAR_MINUTE;

if (!sansAnimations) {
  ecrireDiscours({
    discours,
    minutes,
    pdf: path.join(racine, 'Discours-soutenance.pdf'),
    tex: path.join(racine, 'discours.tex'),
  });
}

console.log(
  `${resultat.diapositives} diapositives · ${resultat.images} images · ` +
  `${Math.round(resultat.octets / 1024 / 1024 * 10) / 10} Mo\n` +
  `discours : ${mots} mots · ${Math.floor(minutes)} min ${Math.round((minutes % 1) * 60)} s à ${MOTS_PAR_MINUTE} mots/minute\n` +
  sortie,
);

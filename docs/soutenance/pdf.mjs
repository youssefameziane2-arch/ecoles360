/**
 * Écriture de documents PDF, sans aucune dépendance.
 *
 * POURQUOI ÉCRIRE UN PDF À LA MAIN. Aucune distribution LaTeX n'est installée
 * sur ce poste, et les documents qui accompagnent la soutenance — le discours,
 * les questions du jury — doivent être lisibles tout de suite. Un PDF de texte
 * est un petit format : des objets numérotés, un flux de commandes de dessin,
 * une table de renvois. Les polices employées, celles de la famille Helvetica,
 * font partie des quatorze que tout lecteur PDF possède déjà : rien à
 * incorporer, et le fichier reste léger.
 *
 * Deux documents s'appuient sur ce moteur : discours-pdf.mjs et questions.mjs.
 */
import fs from 'node:fs';

// ---------------------------------------------------------------------------
//  Encodage et métrique
// ---------------------------------------------------------------------------

/**
 * Table de conversion vers WinAnsi, limitée aux caractères que le discours
 * emploie réellement. Sans elle, les accents sortiraient en points
 * d'interrogation — un PDF ne stocke pas de l'UTF-8 par défaut.
 */
const WINANSI = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87,
  'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, '‘': 0x91, '’': 0x92,
  '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99, 'š': 0x9a,
  '›': 0x9b, 'œ': 0x9c, 'Ÿ': 0x9f, ' ': 0x20, '«': 0xab, '»': 0xbb,
  '·': 0xb7, '×': 0xd7, '±': 0xb1, '²': 0xb2, '½': 0xbd,
  '°': 0xb0, 'À': 0xc0, 'Â': 0xc2, 'Ç': 0xc7, 'È': 0xc8, 'É': 0xc9, 'Ê': 0xca,
  'Ë': 0xcb, 'Î': 0xce, 'Ï': 0xcf, 'Ô': 0xd4, 'Ù': 0xd9, 'Û': 0xdb, 'Ü': 0xdc,
  'à': 0xe0, 'â': 0xe2, 'ç': 0xe7, 'è': 0xe8, 'é': 0xe9, 'ê': 0xea, 'ë': 0xeb,
  'î': 0xee, 'ï': 0xef, 'ô': 0xf4, 'ù': 0xf9, 'û': 0xfb, 'ü': 0xfc,
};

const versWinAnsi = (texte) =>
  Buffer.from([...texte].map((c) => {
    const point = c.codePointAt(0);
    if (point < 128) return point;
    if (WINANSI[c] !== undefined) return WINANSI[c];
    return 0x3f; // point d'interrogation : le caractère est hors table
  }));

/** Largeurs Helvetica, pour mille unités de corps. */
const LARGEURS = (() => {
  const t = {};
  const poser = (chaine, valeur) => { for (const c of chaine) t[c] = valeur; };

  poser(' ', 278); poser('!', 278); poser('"', 355); poser('#$', 556); poser('%', 889);
  poser('&', 667); poser('’\'', 191); poser('()', 333); poser('*', 389); poser('+', 584);
  poser(',', 278); poser('-–', 333); poser('.', 278); poser('/', 278);
  poser('0123456789', 556); poser(':;', 278); poser('<=>', 584); poser('?', 556); poser('@', 1015);
  poser('ABDEHKPRSUVXY', 667); poser('CGNOQTZ', 722); poser('I', 278); poser('J', 500);
  poser('L', 556); poser('M', 833); poser('W', 944); poser('F', 611);
  poser('[]\\', 278); poser('^', 469); poser('_', 556); poser('`', 333);
  poser('abcdeghnopqsuvxyz', 556); poser('f', 278); poser('ij', 222); poser('k', 500);
  poser('l', 222); poser('m', 833); poser('r', 333); poser('t', 278); poser('w', 722);
  poser('{}', 334); poser('|', 260); poser('~', 584);
  poser('«»', 556); poser('—', 1000); poser('…', 1000);

  // Les lettres accentuées ont la largeur de leur lettre de base.
  const accents = { à: 'a', â: 'a', ç: 'c', è: 'e', é: 'e', ê: 'e', ë: 'e', î: 'i', ï: 'i', ô: 'o', ù: 'u', û: 'u', ü: 'u', œ: 'o' };
  for (const [accentue, base] of Object.entries(accents)) t[accentue] = t[base] ?? 556;
  for (const [accentue, base] of Object.entries(accents)) {
    t[accentue.toUpperCase()] = t[base.toUpperCase()] ?? 667;
  }

  return t;
})();

export const largeurTexte = (texte, corps, gras = false) => {
  let total = 0;
  for (const c of texte) total += LARGEURS[c] ?? 556;
  return (total / 1000) * corps * (gras ? 1.06 : 1);
};

/** Découpe un paragraphe en lignes qui tiennent dans la largeur donnée. */
export function couper(texte, largeur, corps, gras = false) {
  const lignes = [];
  let courante = '';

  for (const mot of texte.split(' ')) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (largeurTexte(essai, corps, gras) <= largeur) courante = essai;
    else { if (courante) lignes.push(courante); courante = mot; }
  }
  if (courante) lignes.push(courante);
  return lignes;
}

// ---------------------------------------------------------------------------
//  Écriture du PDF
// ---------------------------------------------------------------------------

export const PAGE_L = 595.28;
export const PAGE_H = 841.89;
export const MARGE = 54;
export const COLONNE = PAGE_L - 2 * MARGE;

const echapperPdf = (texte) => texte.replace(/([\\()])/g, '\\$1');

export class Flux {
  constructor() { this.parties = []; }

  couleur(r, v, b) { this.parties.push(`${r} ${v} ${b} rg`); return this; }

  trait(x, y, l, h, r, v, b) {
    this.parties.push(`${r} ${v} ${b} rg`, `${x} ${y} ${l} ${h} re f`);
    return this;
  }

  texte(x, y, contenu, { police = 'F1', corps = 10.5 } = {}) {
    this.parties.push(`BT /${police} ${corps} Tf ${x} ${y} Td (${echapperPdf(contenu)}) Tj ET`);
    return this;
  }

  rendu() { return this.parties.join('\n'); }
}

export function construirePdf(pages, titreDocument) {
  const objets = [];
  const ajouter = (contenu) => { objets.push(contenu); return objets.length; };

  const polices = {
    F1: ajouter('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),
    F2: ajouter('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'),
    F3: ajouter('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>'),
  };

  const ressources =
    `<< /Font << /F1 ${polices.F1} 0 R /F2 ${polices.F2} 0 R /F3 ${polices.F3} 0 R >> >>`;

  const numerosPages = [];
  const indexPages = ajouter(''); // réservé : la liste des pages se connaît à la fin

  for (const flux of pages) {
    const contenu = flux.rendu();
    const numeroContenu = ajouter({ flux: contenu });
    numerosPages.push(ajouter(
      `<< /Type /Page /Parent ${indexPages} 0 R /MediaBox [0 0 ${PAGE_L} ${PAGE_H}]` +
      ` /Resources ${ressources} /Contents ${numeroContenu} 0 R >>`,
    ));
  }

  objets[indexPages - 1] =
    `<< /Type /Pages /Count ${numerosPages.length} /Kids [${numerosPages.map((n) => `${n} 0 R`).join(' ')}] >>`;

  const catalogue = ajouter(`<< /Type /Catalog /Pages ${indexPages} 0 R >>`);
  const infos = ajouter(`<< /Title (${echapperPdf(titreDocument)}) /Producer (ecoles360) >>`);

  const morceaux = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  let position = morceaux[0].length;
  const decalages = [];

  objets.forEach((objet, i) => {
    decalages[i] = position;
    let corps;
    if (typeof objet === 'object' && objet.flux !== undefined) {
      const donnees = versWinAnsi(objet.flux);
      corps = Buffer.concat([
        Buffer.from(`${i + 1} 0 obj\n<< /Length ${donnees.length} >>\nstream\n`, 'latin1'),
        donnees,
        Buffer.from('\nendstream\nendobj\n', 'latin1'),
      ]);
    } else {
      corps = Buffer.concat([
        Buffer.from(`${i + 1} 0 obj\n`, 'latin1'),
        versWinAnsi(objet),
        Buffer.from('\nendobj\n', 'latin1'),
      ]);
    }
    morceaux.push(corps);
    position += corps.length;
  });

  let table = `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n`;
  for (const decalage of decalages) table += `${String(decalage).padStart(10, '0')} 00000 n \n`;
  table += `trailer\n<< /Size ${objets.length + 1} /Root ${catalogue} 0 R /Info ${infos} 0 R >>\nstartxref\n${position}\n%%EOF\n`;

  morceaux.push(Buffer.from(table, 'latin1'));
  return Buffer.concat(morceaux);
}

// ---------------------------------------------------------------------------
//  Mise en page du discours
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
//  La palette du produit, en composantes de 0 à 1 comme le veut le format
// ---------------------------------------------------------------------------

export const NAVY = [0.114, 0.208, 0.341];
export const ROUGE = [0.902, 0.224, 0.275];
export const GRIS = [0.353, 0.392, 0.447];
export const FILET = [0.882, 0.898, 0.918];
export const ENCRE = [0.1, 0.1, 0.1];
export const AMBRE = [0.914, 0.635, 0.231];

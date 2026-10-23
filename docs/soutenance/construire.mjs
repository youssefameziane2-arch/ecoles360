/**
 * Moteur de composition de la présentation de soutenance.
 *
 * SANS AUCUNE DÉPENDANCE. Un .pptx est une archive ZIP de fichiers XML : Node
 * sait déjà compresser (`zlib`) et il ne manquait que l'en-tête d'archive, une
 * soixantaine de lignes. Ajouter une bibliothèque de génération de documents
 * bureautiques à un dépôt qui n'en a pas besoin coûtait plus cher que de les
 * écrire — et aucune de celles qui existent ne sait poser d'animations.
 *
 * LE SQUELETTE N'EST PAS ÉCRIT ICI, IL EST REPRIS. Les parties immuables d'un
 * .pptx — thème, masque, disposition, masque des notes — viennent du dossier
 * `squelette/`, extrait d'un fichier qui s'ouvre correctement dans PowerPoint.
 * Les réécrire de mémoire aurait été le meilleur moyen de produire un fichier
 * que PowerPoint propose de « réparer », sans jamais dire ce qui cloche.
 *
 * Unité de placement : le POINT typographique. La diapositive mesure
 * 1440 × 810 points, soit le format 16:9 des diapositives larges.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const EMU_PAR_POINT = 12700;
export const LARGEUR = 1440;
export const HAUTEUR = 810;

/**
 * Dimensions réelles d'une image PNG, lues dans son en-tête.
 *
 * SANS CETTE LECTURE, LES IMAGES SE DÉFORMENT : la hauteur était calculée à
 * partir d'un rapport saisi à la main dans le contenu, et la moindre reprise
 * d'une capture changeait ses proportions sans que personne ne corrige le
 * nombre. Le fichier porte sa taille : autant la lui demander.
 */
export function dimensions(chemin) {
  const entete = Buffer.alloc(24);
  const descripteur = fs.openSync(chemin, 'r');
  fs.readSync(descripteur, entete, 0, 24, 0);
  fs.closeSync(descripteur);

  if (entete.readUInt32BE(0) !== 0x89504e47) {
    throw new Error(`${path.basename(chemin)} : seul le format PNG est lu ici`);
  }

  return { largeur: entete.readUInt32BE(16), hauteur: entete.readUInt32BE(20) };
}

export const rapport = (chemin) => {
  const { largeur, hauteur } = dimensions(chemin);
  return largeur / hauteur;
};

const SQUELETTE = path.join(import.meta.dirname, 'squelette');

/** Les parties du squelette, recopiées telles quelles dans l'archive. */
const PARTIES_FIXES = [
  'ppt/theme/theme1.xml',
  'ppt/slideMasters/slideMaster1.xml',
  'ppt/slideMasters/_rels/slideMaster1.xml.rels',
  'ppt/slideLayouts/slideLayout1.xml',
  'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
  'ppt/notesMasters/notesMaster1.xml',
  'ppt/notesMasters/_rels/notesMaster1.xml.rels',
  'ppt/presProps.xml',
  'ppt/viewProps.xml',
  'ppt/tableStyles.xml',
];

// ---------------------------------------------------------------------------
//  Archive ZIP
// ---------------------------------------------------------------------------

const TABLE_CRC = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(donnees) {
  let c = -1;
  for (const octet of donnees) c = TABLE_CRC[(c ^ octet) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function archiver(entrees) {
  const morceaux = [];
  const central = [];
  let position = 0;

  for (const { nom, donnees } of entrees) {
    const brut = Buffer.isBuffer(donnees) ? donnees : Buffer.from(donnees, 'utf8');
    const comprime = zlib.deflateRawSync(brut, { level: 9 });
    const nomBrut = Buffer.from(nom, 'utf8');
    const somme = crc32(brut);

    const entete = Buffer.alloc(30);
    entete.writeUInt32LE(0x04034b50, 0);
    entete.writeUInt16LE(20, 4);
    entete.writeUInt16LE(0, 6);
    entete.writeUInt16LE(8, 8);
    entete.writeUInt16LE(0, 10);
    entete.writeUInt16LE(0x21, 12); // 1980-01-01 : une date fixe rend l'archive reproductible
    entete.writeUInt32LE(somme, 14);
    entete.writeUInt32LE(comprime.length, 18);
    entete.writeUInt32LE(brut.length, 22);
    entete.writeUInt16LE(nomBrut.length, 26);
    entete.writeUInt16LE(0, 28);

    morceaux.push(entete, nomBrut, comprime);

    const fiche = Buffer.alloc(46);
    fiche.writeUInt32LE(0x02014b50, 0);
    fiche.writeUInt16LE(20, 4);
    fiche.writeUInt16LE(20, 6);
    fiche.writeUInt16LE(0, 8);
    fiche.writeUInt16LE(8, 10);
    fiche.writeUInt16LE(0, 12);
    fiche.writeUInt16LE(0x21, 14);
    fiche.writeUInt32LE(somme, 16);
    fiche.writeUInt32LE(comprime.length, 20);
    fiche.writeUInt32LE(brut.length, 24);
    fiche.writeUInt16LE(nomBrut.length, 28);
    fiche.writeUInt32LE(0, 36);
    fiche.writeUInt32LE(position, 42);
    central.push(fiche, nomBrut);

    position += entete.length + nomBrut.length + comprime.length;
  }

  const corps = Buffer.concat(morceaux);
  const repertoire = Buffer.concat(central);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(entrees.length, 8);
  fin.writeUInt16LE(entrees.length, 10);
  fin.writeUInt32LE(repertoire.length, 12);
  fin.writeUInt32LE(corps.length, 16);

  return Buffer.concat([corps, repertoire, fin]);
}

// ---------------------------------------------------------------------------
//  Outils XML
// ---------------------------------------------------------------------------

export const echapper = (valeur) =>
  String(valeur)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const emu = (points) => Math.round(points * EMU_PAR_POINT);

const POLICE = 'Arial';

const police = (nom = POLICE) =>
  `<a:latin typeface="${nom}" pitchFamily="34" charset="0"/>` +
  `<a:ea typeface="${nom}" pitchFamily="34" charset="-122"/>` +
  `<a:cs typeface="${nom}" pitchFamily="34" charset="-120"/>`;

/** Remplissage : couleur unie, dégradé linéaire, ou rien. */
function remplissage(option) {
  if (!option) return '<a:noFill/>';
  if (typeof option === 'string') return `<a:solidFill><a:srgbClr val="${option}"/></a:solidFill>`;

  const { de, vers, angle = 5400000, opaciteDe = 100, opaciteVers = 100 } = option;
  const teinte = (couleur, opacite) =>
    opacite === 100
      ? `<a:srgbClr val="${couleur}"/>`
      : `<a:srgbClr val="${couleur}"><a:alpha val="${Math.round(opacite * 1000)}"/></a:srgbClr>`;

  return (
    '<a:gradFill rotWithShape="1"><a:gsLst>' +
    `<a:gs pos="0">${teinte(de, opaciteDe)}</a:gs>` +
    `<a:gs pos="100000">${teinte(vers, opaciteVers)}</a:gs>` +
    `</a:gsLst><a:lin ang="${angle}" scaled="0"/></a:gradFill>`
  );
}

function bordure(option) {
  if (!option) return '<a:ln><a:noFill/></a:ln>';
  const { couleur = '000000', epaisseur = 1, pointilles = false } = option;
  return (
    `<a:ln w="${emu(epaisseur)}" cap="flat">` +
    `<a:solidFill><a:srgbClr val="${couleur}"/></a:solidFill>` +
    (pointilles ? '<a:prstDash val="dash"/>' : '<a:prstDash val="solid"/>') +
    '</a:ln>'
  );
}

// ---------------------------------------------------------------------------
//  Diapositive
// ---------------------------------------------------------------------------

class Diapositive {
  constructor(presentation, options = {}) {
    this.presentation = presentation;
    this.formes = [];
    this.images = [];
    this.liens = [];
    this.animes = [];
    this.prochainId = 2;
    this.fond = options.fond ?? 'FFFFFF';
    this.transition = options.transition ?? 'fade';
    this.texteNotes = '';
    this.titreInterne = options.nom ?? `Diapositive ${presentation.diapositives.length + 1}`;
  }

  id() {
    return this.prochainId++;
  }

  /**
   * Déclare un lien et rend la balise à poser dans le descripteur de la forme.
   *
   * LES IDENTIFIANTS DE RELATION SONT DES JETONS, résolus à l'écriture : une
   * image ajoutée après un lien aurait sinon décalé toute la numérotation, et
   * les liens auraient pointé sur les images.
   */
  lien(cible) {
    if (!cible) return '';
    if (!this.liens.includes(cible)) this.liens.push(cible);
    return `<a:hlinkClick xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="{{LIEN:${this.liens.indexOf(cible)}}}"/>`;
  }

  /** Retient la forme et, si elle est animée, l'ordre de son apparition. */
  poser(xml, id, anime) {
    this.formes.push(xml);
    if (anime) this.animes.push(id);
    return this;
  }

  //  ----- primitives -------------------------------------------------------

  forme({
    x, y, l, h,
    geom = 'rect',
    rayon,
    fond: couleurFond,
    trait,
    ombre = false,
    rotation,
    anime = true,
    vers,
  }) {
    const id = this.id();
    const ajustement =
      geom === 'roundRect' && rayon !== undefined
        ? `<a:avLst><a:gd name="adj" fmla="val ${Math.round((rayon / Math.min(l, h)) * 100000)}"/></a:avLst>`
        : '<a:avLst/>';

    const effet = ombre
      ? '<a:effectLst><a:outerShdw blurRad="190500" dist="38100" dir="5400000" rotWithShape="0">' +
        '<a:srgbClr val="1D3557"><a:alpha val="13000"/></a:srgbClr></a:outerShdw></a:effectLst>'
      : '';

    const xml =
      '<p:sp><p:nvSpPr>' +
      `<p:cNvPr id="${id}" name="Forme ${id}">${this.lien(vers)}</p:cNvPr><p:cNvSpPr/><p:nvPr/>` +
      '</p:nvSpPr><p:spPr><a:xfrm' +
      (rotation ? ` rot="${Math.round(rotation * 60000)}"` : '') +
      `><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(l)}" cy="${emu(h)}"/></a:xfrm>` +
      `<a:prstGeom prst="${geom}">${ajustement}</a:prstGeom>` +
      remplissage(couleurFond) +
      bordure(trait) +
      effet +
      '</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="fr-FR"/></a:p></p:txBody></p:sp>';

    return this.poser(xml, id, anime);
  }

  /**
   * Bloc de texte.
   *
   * `lignes` accepte une chaîne, un objet de paragraphe, ou un tableau des
   * deux. Un paragraphe dont le `texte` est lui-même un tableau porte
   * plusieurs styles sur une même ligne.
   */
  texte({
    x, y, l, h,
    lignes,
    taille = 22,
    couleur = '1A1A1A',
    gras = false,
    italique = false,
    aligne = 'l',
    interligne = 1.25,
    espacement = 0,
    ancrage = 't',
    majuscules = false,
    anime = true,
    ajuster = false,
    vers,
  }) {
    const id = this.id();
    const liste = Array.isArray(lignes) ? lignes : [lignes];

    const paragraphes = liste
      .map((entree) => {
        const p = typeof entree === 'string' ? { texte: entree } : entree;
        const morceaux = Array.isArray(p.texte) ? p.texte : [{ texte: p.texte }];

        const runs = morceaux
          .map((m) => {
            const t = m.texte ?? '';
            const style =
              `<a:rPr lang="fr-FR" sz="${Math.round((m.taille ?? p.taille ?? taille) * 100)}"` +
              ` b="${(m.gras ?? p.gras ?? gras) ? 1 : 0}"` +
              ` i="${(m.italique ?? p.italique ?? italique) ? 1 : 0}"` +
              ` spc="${Math.round((m.espacement ?? p.espacement ?? espacement) * 100)}" dirty="0">` +
              `<a:solidFill><a:srgbClr val="${m.couleur ?? p.couleur ?? couleur}"/></a:solidFill>` +
              police(m.police) +
              '</a:rPr>';
            const contenu = (m.majuscules ?? p.majuscules ?? majuscules) ? t.toUpperCase() : t;
            return `<a:r>${style}<a:t>${echapper(contenu)}</a:t></a:r>`;
          })
          .join('');

        const avant = p.avant ? `<a:spcBef><a:spcPts val="${Math.round(p.avant * 100)}"/></a:spcBef>` : '';
        const puce = p.puce
          ? `<a:buClr><a:srgbClr val="${p.couleurPuce ?? 'E63946'}"/></a:buClr>` +
            '<a:buFont typeface="Arial" pitchFamily="34" charset="0"/><a:buChar char="&#8226;"/>'
          : '<a:buNone/>';
        const retrait = p.puce ? ' marL="180000" indent="-180000"' : ' marL="0" indent="0"';

        const proprietes =
          `<a:pPr algn="${p.aligne ?? aligne}"${retrait}>` +
          `<a:lnSpc><a:spcPct val="${Math.round((p.interligne ?? interligne) * 100000)}"/></a:lnSpc>` +
          avant +
          puce +
          '</a:pPr>';

        return `<a:p>${proprietes}${runs}</a:p>`;
      })
      .join('');

    const xml =
      '<p:sp><p:nvSpPr>' +
      `<p:cNvPr id="${id}" name="Texte ${id}">${this.lien(vers)}</p:cNvPr><p:cNvSpPr txBox="1"/><p:nvPr/>` +
      '</p:nvSpPr><p:spPr>' +
      `<a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(l)}" cy="${emu(h)}"/></a:xfrm>` +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln>' +
      '</p:spPr><p:txBody>' +
      `<a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0" anchor="${ancrage}">` +
      (ajuster ? '<a:normAutofit/>' : '') +
      '</a:bodyPr><a:lstStyle/>' +
      paragraphes +
      '</p:txBody></p:sp>';

    return this.poser(xml, id, anime);
  }

  ligne({ x1, y1, x2, y2, couleur = 'E1E5EA', epaisseur = 1, pointilles = false, fleche = false, anime = true }) {
    const id = this.id();
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const l = Math.abs(x2 - x1);
    const h = Math.abs(y2 - y1);
    const retourne = (x2 < x1 ? ' flipH="1"' : '') + (y2 < y1 ? ' flipV="1"' : '');

    const xml =
      '<p:cxnSp><p:nvCxnSpPr>' +
      `<p:cNvPr id="${id}" name="Trait ${id}"/><p:cNvCxnSpPr/><p:nvPr/>` +
      '</p:nvCxnSpPr><p:spPr>' +
      `<a:xfrm${retourne}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(l)}" cy="${emu(h)}"/></a:xfrm>` +
      '<a:prstGeom prst="line"><a:avLst/></a:prstGeom>' +
      `<a:ln w="${emu(epaisseur)}" cap="rnd">` +
      `<a:solidFill><a:srgbClr val="${couleur}"/></a:solidFill>` +
      `<a:prstDash val="${pointilles ? 'dash' : 'solid'}"/>` +
      (fleche ? '<a:tailEnd type="triangle" w="med" len="med"/>' : '') +
      '</a:ln></p:spPr></p:cxnSp>';

    return this.poser(xml, id, anime);
  }

  image({ x, y, l, h, fichier, trait, anime = true, rayon, vers }) {
    const id = this.id();
    const nom = this.presentation.enregistrerImage(fichier);
    if (!this.images.includes(nom)) this.images.push(nom);
    const rId = `{{IMG:${this.images.indexOf(nom)}}}`;

    // UNE IMAGE DÉFORMÉE NE SE VOIT QU'À LA PROJECTION. Mieux vaut un
    // avertissement à la construction qu'un visage écrasé devant le jury.
    const naturel = rapport(fichier);
    const demande = l / h;
    if (Math.abs(demande - naturel) / naturel > 0.02) {
      console.warn(
        `  ! ${path.basename(fichier)} : déformée de ${Math.round((demande / naturel - 1) * 100)} %` +
        ` (rapport naturel ${naturel.toFixed(3)}, demandé ${demande.toFixed(3)})`,
      );
    }

    const geom =
      rayon !== undefined
        ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.round((rayon / Math.min(l, h)) * 100000)}"/></a:avLst></a:prstGeom>`
        : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';

    const xml =
      '<p:pic><p:nvPicPr>' +
      `<p:cNvPr id="${id}" name="Image ${id}">${this.lien(vers)}</p:cNvPr>` +
      '<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/>' +
      '</p:nvPicPr>' +
      `<p:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
      '<p:spPr>' +
      `<a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(l)}" cy="${emu(h)}"/></a:xfrm>` +
      geom +
      bordure(trait) +
      '</p:spPr></p:pic>';

    return this.poser(xml, id, anime);
  }

  notes(texte) {
    this.texteNotes = texte;
    return this;
  }

  //  ----- rendu ------------------------------------------------------------

  /**
   * Chronologie des apparitions.
   *
   * Les enfants d'un groupe de déclenchement s'exécutent EN PARALLÈLE : c'est
   * le délai croissant porté par chacun qui les met en file, et non leur ordre
   * d'écriture. Sans ces délais, tout apparaîtrait d'un coup.
   */
  chronologie() {
    if (!this.animes.length) return '';

    const DUREE = 400;
    const PAS = 200;
    let compteur = 4;

    const effets = this.animes
      .map((spid, rang) => {
        const idGroupe = compteur++;
        const idEffet = compteur++;
        const idSet = compteur++;
        const idFondu = compteur++;

        return (
          `<p:par><p:cTn id="${idGroupe}" fill="hold">` +
          `<p:stCondLst><p:cond delay="${rang * PAS}"/></p:stCondLst><p:childTnLst>` +
          `<p:par><p:cTn id="${idEffet}" presetID="10" presetClass="entr" presetSubtype="0"` +
          ' fill="hold" grpId="0" nodeType="afterEffect">' +
          '<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
          `<p:set><p:cBhvr><p:cTn id="${idSet}" dur="1" fill="hold">` +
          '<p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>' +
          `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>` +
          '<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst>' +
          '</p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>' +
          '<p:animEffect transition="in" filter="fade"><p:cBhvr>' +
          `<p:cTn id="${idFondu}" dur="${DUREE}"/>` +
          `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>` +
          '</p:cBhvr></p:animEffect>' +
          '</p:childTnLst></p:cTn></p:par>' +
          '</p:childTnLst></p:cTn></p:par>'
        );
      })
      .join('');

    return (
      '<p:timing><p:tnLst><p:par>' +
      '<p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>' +
      '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' +
      '<p:par><p:cTn id="3" fill="hold">' +
      '<p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst>' +
      effets +
      '</p:childTnLst></p:cTn></p:par>' +
      '</p:childTnLst></p:cTn>' +
      '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>' +
      '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst>' +
      '</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>'
    );
  }

  /** Les jetons de relation deviennent des identifiants, images d'abord. */
  resoudre(xml) {
    return xml
      .replace(/\{\{IMG:(\d+)\}\}/g, (_, n) => `rId${Number(n) + 1}`)
      .replace(/\{\{LIEN:(\d+)\}\}/g, (_, n) => `rId${this.images.length + Number(n) + 1}`);
  }

  xml({ animations }) {
    const transition =
      this.transition === 'aucune'
        ? ''
        : `<p:transition spd="med"><p:${this.transition}/></p:transition>`;

    return this.resoudre(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
      ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
      ' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
      `<p:cSld name="${echapper(this.titreInterne)}">` +
      `<p:bg><p:bgPr>${remplissage(this.fond)}<a:effectLst/></p:bgPr></p:bg>` +
      '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
      '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>' +
      '<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
      this.formes.join('') +
      '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>' +
      transition +
      (animations ? this.chronologie() : '') +
      '</p:sld>'
    );
  }
}

// ---------------------------------------------------------------------------
//  Présentation
// ---------------------------------------------------------------------------

export class Presentation {
  constructor({ titre = 'Présentation', auteur = '' } = {}) {
    this.titre = titre;
    this.auteur = auteur;
    this.diapositives = [];
    this.medias = new Map();
  }

  diapositive(options) {
    const d = new Diapositive(this, options);
    this.diapositives.push(d);
    return d;
  }

  /** Les images sont dédoublonnées par chemin : une même capture ne pèse qu'une fois. */
  enregistrerImage(chemin) {
    if (this.medias.has(chemin)) return this.medias.get(chemin).nom;
    const extension = path.extname(chemin).toLowerCase();
    const nom = `image${this.medias.size + 1}${extension}`;
    this.medias.set(chemin, { nom, extension });
    return nom;
  }

  ecrire(destination, { animations = true } = {}) {
    const entrees = [];
    const n = this.diapositives.length;

    for (const partie of PARTIES_FIXES) {
      entrees.push({ nom: partie, donnees: fs.readFileSync(path.join(SQUELETTE, partie)) });
    }

    for (const [chemin, { nom }] of this.medias) {
      entrees.push({ nom: `ppt/media/${nom}`, donnees: fs.readFileSync(chemin) });
    }

    this.diapositives.forEach((d, index) => {
      const numero = index + 1;
      entrees.push({ nom: `ppt/slides/slide${numero}.xml`, donnees: d.xml({ animations }) });

      const liens = d.images.map(
        (nomImage, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${nomImage}"/>`,
      );

      d.liens.forEach((cible, i) => {
        liens.push(
          `<Relationship Id="rId${d.images.length + i + 1}"` +
          ' Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink"' +
          ` Target="${echapper(cible)}" TargetMode="External"/>`,
        );
      });

      const rangDisposition = d.images.length + d.liens.length + 1;
      liens.push(
        `<Relationship Id="rId${rangDisposition}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`,
      );
      if (d.texteNotes) {
        liens.push(
          `<Relationship Id="rId${rangDisposition + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${numero}.xml"/>`,
        );
      }

      entrees.push({
        nom: `ppt/slides/_rels/slide${numero}.xml.rels`,
        donnees:
          '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          liens.join('') +
          '</Relationships>',
      });

      if (d.texteNotes) {
        entrees.push({ nom: `ppt/notesSlides/notesSlide${numero}.xml`, donnees: notesXml(d.texteNotes) });
        entrees.push({
          nom: `ppt/notesSlides/_rels/notesSlide${numero}.xml.rels`,
          donnees:
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster" Target="../notesMasters/notesMaster1.xml"/>' +
            `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide${numero}.xml"/>` +
            '</Relationships>',
        });
      }
    });

    //  presentation.xml et ses liens
    const liensPresentation = [
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>',
    ];
    const sldIds = [];
    for (let i = 0; i < n; i += 1) {
      const rId = `rId${i + 2}`;
      liensPresentation.push(
        `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
      );
      sldIds.push(`<p:sldId id="${256 + i}" r:id="${rId}"/>`);
    }
    const base = n + 2;
    liensPresentation.push(
      `<Relationship Id="rId${base}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesMaster" Target="notesMasters/notesMaster1.xml"/>`,
      `<Relationship Id="rId${base + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/>`,
      `<Relationship Id="rId${base + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/viewProps" Target="viewProps.xml"/>`,
      `<Relationship Id="rId${base + 3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>`,
      `<Relationship Id="rId${base + 4}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/tableStyles" Target="tableStyles.xml"/>`,
    );

    entrees.push({
      nom: 'ppt/_rels/presentation.xml.rels',
      donnees:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        liensPresentation.join('') +
        '</Relationships>',
    });

    entrees.push({
      nom: 'ppt/presentation.xml',
      donnees:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
        ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
        ' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"' +
        ' saveSubsetFonts="1" autoCompressPictures="0">' +
        '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
        `<p:sldIdLst>${sldIds.join('')}</p:sldIdLst>` +
        `<p:notesMasterIdLst><p:notesMasterId r:id="rId${base}"/></p:notesMasterIdLst>` +
        `<p:sldSz cx="${emu(LARGEUR)}" cy="${emu(HAUTEUR)}"/>` +
        `<p:notesSz cx="${emu(HAUTEUR)}" cy="${emu(LARGEUR)}"/>` +
        '</p:presentation>',
    });

    //  Types de contenu
    const extensions = new Set([...this.medias.values()].map((m) => m.extension.replace('.', '')));
    const typeImage = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif' };

    const surcharges = [
      '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>',
      '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>',
      '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>',
      '<Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/>',
      '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>',
      '<Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>',
      '<Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>',
      '<Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>',
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>',
    ];
    this.diapositives.forEach((d, i) => {
      surcharges.push(
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
      );
      if (d.texteNotes) {
        surcharges.push(
          `<Override PartName="/ppt/notesSlides/notesSlide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`,
        );
      }
    });

    entrees.unshift({
      nom: '[Content_Types].xml',
      donnees:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        [...extensions].map((e) => `<Default Extension="${e}" ContentType="${typeImage[e] ?? 'application/octet-stream'}"/>`).join('') +
        surcharges.join('') +
        '</Types>',
    });

    entrees.push({
      nom: '_rels/.rels',
      donnees:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>' +
        '</Relationships>',
    });

    entrees.push({
      nom: 'docProps/core.xml',
      donnees:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"' +
        ' xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"' +
        ' xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
        `<dc:title>${echapper(this.titre)}</dc:title>` +
        `<dc:creator>${echapper(this.auteur)}</dc:creator>` +
        `<cp:lastModifiedBy>${echapper(this.auteur)}</cp:lastModifiedBy>` +
        '</cp:coreProperties>',
    });

    entrees.push({
      nom: 'docProps/app.xml',
      donnees:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"' +
        ' xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">' +
        `<Slides>${n}</Slides><Application>Microsoft Office PowerPoint</Application>` +
        '</Properties>',
    });

    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, archiver(entrees));

    return { diapositives: n, images: this.medias.size, octets: fs.statSync(destination).size };
  }
}

function notesXml(texte) {
  const paragraphes = String(texte)
    .split('\n')
    .map(
      (ligne) =>
        '<a:p><a:pPr><a:lnSpc><a:spcPct val="110000"/></a:lnSpc></a:pPr>' +
        `<a:r><a:rPr lang="fr-FR" sz="1200" dirty="0"/><a:t>${echapper(ligne)}</a:t></a:r></a:p>`,
    )
    .join('');

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
    ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
    ' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
    '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/>' +
    '<a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Zone de texte des notes"/>' +
    '<p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>' +
    '<p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>' +
    '<p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>' +
    paragraphes +
    '</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>'
  );
}

/**
 * Contrôle du fichier produit, faute de PowerPoint sur ce poste.
 *
 * Un .pptx mal formé ne s'ouvre pas : PowerPoint propose de le « réparer »
 * sans jamais dire ce qui cloche. Ces trois contrôles attrapent ce qui
 * provoque ce message.
 *
 *   1. l'archive se relit et chaque entrée se décompresse ;
 *   2. chaque partie XML est bien formée — contrôlée par un vrai analyseur,
 *      celui du navigateur, et non par un comptage de balises ;
 *   3. toute relation déclarée pointe sur une partie qui existe, et toute
 *      partie est déclarée dans [Content_Types].xml.
 *
 * Usage : node docs/soutenance/verifier.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const ARCHIVE = path.join(import.meta.dirname, 'Soutenance-ecoles360.pptx');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9357;

// --------------------------------------------------------------- lecture ---

function lireArchive(chemin) {
  const octets = fs.readFileSync(chemin);
  const fin = octets.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (fin === -1) throw new Error('fin d’archive introuvable');

  const nombre = octets.readUInt16LE(fin + 10);
  let position = octets.readUInt32LE(fin + 16);
  const entrees = new Map();

  for (let i = 0; i < nombre; i += 1) {
    if (octets.readUInt32LE(position) !== 0x02014b50) throw new Error('fiche de répertoire corrompue');
    const methode = octets.readUInt16LE(position + 10);
    const tailleComprimee = octets.readUInt32LE(position + 20);
    const tailleBrute = octets.readUInt32LE(position + 24);
    const longueurNom = octets.readUInt16LE(position + 28);
    const longueurExtra = octets.readUInt16LE(position + 30);
    const longueurCommentaire = octets.readUInt16LE(position + 32);
    const debutLocal = octets.readUInt32LE(position + 42);
    const nom = octets.toString('utf8', position + 46, position + 46 + longueurNom);

    const nomLocal = octets.readUInt16LE(debutLocal + 26);
    const extraLocal = octets.readUInt16LE(debutLocal + 28);
    const depart = debutLocal + 30 + nomLocal + extraLocal;
    const donnees = octets.subarray(depart, depart + tailleComprimee);

    const contenu = methode === 8 ? zlib.inflateRawSync(donnees) : donnees;
    if (contenu.length !== tailleBrute) throw new Error(`${nom} : taille décompressée inattendue`);

    entrees.set(nom, contenu);
    position += 46 + longueurNom + longueurExtra + longueurCommentaire;
  }

  return entrees;
}

const entrees = lireArchive(ARCHIVE);
console.log(`archive : ${entrees.size} entrées, toutes décompressées`);

// --------------------------------------------------- relations et types ---

const problemes = [];
const typesDeclares = new Set(
  [...entrees.get('[Content_Types].xml').toString('utf8').matchAll(/PartName="([^"]+)"/g)].map((m) => m[1]),
);
const extensionsDeclarees = new Set(
  [...entrees.get('[Content_Types].xml').toString('utf8').matchAll(/Extension="([^"]+)"/g)].map((m) => m[1].toLowerCase()),
);

for (const nom of entrees.keys()) {
  if (nom === '[Content_Types].xml') continue;
  // `path.extname` rend une chaîne vide pour « .rels », dont le nom entier
  // est l'extension : le contrôle doit donc lire après le dernier point.
  const base = path.posix.basename(nom);
  const extension = base.slice(base.lastIndexOf('.') + 1).toLowerCase();
  if (typesDeclares.has(`/${nom}`)) continue;
  if (extensionsDeclarees.has(extension)) continue;
  problemes.push(`type de contenu non déclaré : ${nom}`);
}

for (const [nom, contenu] of entrees) {
  if (!nom.endsWith('.rels')) continue;
  const base = path.posix.dirname(path.posix.dirname(nom));
  // Les cibles externes — liens vers un site ou vers un fichier posé à côté
  // de la présentation — ne sont pas des parties de l'archive.
  for (const lien of contenu.toString('utf8').matchAll(/<Relationship[^>]*Target="([^"]+)"[^>]*>/g)) {
    const cible = lien[1];
    if (/TargetMode="External"/.test(lien[0])) continue;
    if (/^https?:/.test(cible)) continue;
    const resolu = path.posix.normalize(path.posix.join(base === '.' ? '' : base, cible));
    if (!entrees.has(resolu)) problemes.push(`relation cassée : ${nom} → ${cible}`);
  }
}

const nombreDiapositives = [...entrees.keys()].filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).length;
const declarees = [...entrees.get('ppt/presentation.xml').toString('utf8').matchAll(/<p:sldId /g)].length;
if (nombreDiapositives !== declarees) {
  problemes.push(`${nombreDiapositives} diapositives présentes, ${declarees} déclarées dans presentation.xml`);
}

// ------------------------------------------------------------ analyse XML ---

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let socket;
let numero = 0;
const attentes = new Map();

function envoyer(method, params = {}) {
  const id = ++numero;
  return new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(() => { attentes.delete(id); rejeter(new Error(method)); }, 60_000);
    attentes.set(id, {
      resoudre: (v) => { clearTimeout(minuterie); resoudre(v); },
      rejeter: (e) => { clearTimeout(minuterie); rejeter(e); },
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

const profil = await fsp.mkdtemp(path.join(os.tmpdir(), 'edge-verif-'));
const edge = spawn(EDGE, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profil}`,
  '--no-first-run', '--disable-gpu', 'about:blank',
], { stdio: 'ignore' });

try {
  let cible = null;
  for (let essai = 0; essai < 60 && !cible; essai += 1) {
    await pause(500);
    try {
      cible = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((c) => c.type === 'page');
    } catch { /* pas encore prêt */ }
  }
  if (!cible) throw new Error('Edge n’a pas ouvert son port de débogage.');

  socket = new WebSocket(cible.webSocketDebuggerUrl);
  socket.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    const a = attentes.get(m.id);
    if (!a) return;
    attentes.delete(m.id);
    if (m.error) a.rejeter(new Error(m.error.message));
    else a.resoudre(m.result);
  });
  await new Promise((r, j) => {
    socket.addEventListener('open', r, { once: true });
    socket.addEventListener('error', j, { once: true });
  });
  await envoyer('Runtime.enable');

  let analysees = 0;
  for (const [nom, contenu] of entrees) {
    if (!nom.endsWith('.xml') && !nom.endsWith('.rels')) continue;

    const { result } = await envoyer('Runtime.evaluate', {
      expression: `(() => {
        const d = new DOMParser().parseFromString(${JSON.stringify(contenu.toString('utf8'))}, 'application/xml');
        const e = d.querySelector('parsererror');
        return e ? e.textContent.replace(/\\s+/g, ' ').slice(0, 180) : 'ok';
      })()`,
      returnByValue: true,
    });

    if (result.value !== 'ok') problemes.push(`XML mal formé — ${nom} : ${result.value}`);
    analysees += 1;
  }

  console.log(`XML    : ${analysees} parties analysées par un vrai analyseur`);
} finally {
  socket?.close();
  edge.kill();
  await fsp.rm(profil, { recursive: true, force: true }).catch(() => {});
}

// ------------------------------------------------------------------ bilan ---

console.log(`taille : ${Math.round(fs.statSync(ARCHIVE).size / 1024 / 1024 * 10) / 10} Mo`);

if (problemes.length) {
  console.log(`\n${problemes.length} problème(s) :`);
  for (const p of problemes) console.log(`  · ${p}`);
  process.exitCode = 1;
} else {
  console.log('\nAucun problème détecté.');
}

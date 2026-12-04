/**
 * Captures des livrables de conception, pour les figures du rapport.
 *
 * Les livrables sont des pages HTML autonomes remises au client — benchmark,
 * maquettes fonctionnelles, fondation visuelle, système de design. Le rapport
 * en montre des extraits : il faut donc les photographier, et non les
 * redessiner.
 *
 * MÊME PRINCIPE QUE capturer.mjs : Edge piloté par CDP, aucune dépendance.
 *
 * LA RECHERCHE TRAVERSE LES RACINES FANTÔMES. Le livrable des maquettes rend
 * tout son contenu dans un `shadowRoot` ; un `document.querySelectorAll` s'y
 * arrête et ne trouve rien, ce qui donnait des captures vides sans message
 * d'erreur.
 *
 * Usage : node docs/rapport-pfa/capturer-livrables.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9344;
const SORTIE = path.join(import.meta.dirname, 'figures');
const TELECHARGEMENTS = 'C:/Users/Pc/Downloads';

const LARGEUR = 1440;

/**
 * Les extraits à photographier.
 *
 * `motif` repère un titre dans la page ; la capture part d'un peu au-dessus de
 * lui et court sur `hauteur` pixels. `element` prend plutôt le rectangle exact
 * d'un sélecteur, ce qu'on veut pour le bandeau d'en-tête.
 *
 * LE REPÈRE EST UNE EXPRESSION RÉGULIÈRE, PAS UN LIBELLÉ EXACT : les intitulés
 * d'écran des maquettes contiennent un tiret cadratin, et une comparaison
 * littérale échouait silencieusement sur ce seul caractère.
 */
const EXTRAITS = [
  {
    fichier: 'bandeau-ensaf',
    source: path.join(import.meta.dirname, 'bandeau-ensaf.html'),
    element: '.bandeau',
    echelle: 2,
  },

  {
    fichier: 'livrable-benchmark-grille',
    source: `${TELECHARGEMENTS}/Benchmark écoles360 (standalone).html`,
    motif: '^Grille comparative$',
    avant: 90,
    hauteur: 830,
  },
  {
    fichier: 'livrable-benchmark-positionnement',
    source: `${TELECHARGEMENTS}/Benchmark écoles360 (standalone).html`,
    motif: '^Carte de positionnement$',
    avant: 90,
    hauteur: 900,
  },

  {
    fichier: 'livrable-wireframe-accueil',
    source: `${TELECHARGEMENTS}/Wireframe écoles360 (hors-ligne).html`,
    motif: 'Accueil\\s*[—–-]\\s*desktop',
    avant: 30,
    hauteur: 1250,
  },
  {
    fichier: 'livrable-wireframe-crm',
    source: `${TELECHARGEMENTS}/Wireframe écoles360 (hors-ligne).html`,
    motif: 'Admin\\s*[—–-]\\s*CRM Clients',
    avant: 30,
    hauteur: 965,
  },

  {
    fichier: 'livrable-fondation-palette',
    source: `${TELECHARGEMENTS}/Fondation visuelle écoles360.html`,
    motif: '^Nommée, chiffrée, justifiée$',
    avant: 110,
    hauteur: 1050,
  },
  {
    fichier: 'livrable-fondation-typographie',
    source: `${TELECHARGEMENTS}/Fondation visuelle écoles360.html`,
    motif: '^Bricolage\\s*×\\s*Instrument',
    avant: 110,
    hauteur: 980,
  },

  {
    fichier: 'livrable-ds-composants',
    source: `${TELECHARGEMENTS}/Design System écoles360.html`,
    motif: '^Composants$',
    titre: true,
    avant: 50,
    hauteur: 1010,
    x: 30,
    largeur: 1020,
  },
  {
    fichier: 'livrable-ds-couleurs',
    source: `${TELECHARGEMENTS}/Design System écoles360.html`,
    motif: '^Couleurs$',
    titre: true,
    avant: 50,
    hauteur: 980,
    x: 30,
    largeur: 1020,
  },
];

// ---------------------------------------------------------------------------
//  Client CDP minimal
// ---------------------------------------------------------------------------

let socket;
let numero = 0;
const attentes = new Map();
const DELAI = 60_000;

function envoyer(method, params = {}) {
  const id = ++numero;

  return new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(() => {
      attentes.delete(id);
      rejeter(new Error(`${method} : aucune réponse après ${DELAI / 1000} s`));
    }, DELAI);

    attentes.set(id, {
      resoudre: (v) => { clearTimeout(minuterie); resoudre(v); },
      rejeter: (e) => { clearTimeout(minuterie); rejeter(e); },
    });

    socket.send(JSON.stringify({ id, method, params }));
  });
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const versUrl = (chemin) =>
  'file:///' + chemin.replace(/\\/g, '/').replace(/ /g, '%20')
    .replace(/\(/g, '%28').replace(/\)/g, '%29')
    .replace(/é/g, '%C3%A9').replace(/è/g, '%C3%A8');

/** Cherche un rectangle dans la page, racines fantômes comprises. */
function expressionRectangle(extrait) {
  if (extrait.element) {
    return `(() => {
      const n = document.querySelector(${JSON.stringify(extrait.element)});
      if (!n) return null;
      const r = n.getBoundingClientRect();
      return JSON.stringify({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height });
    })()`;
  }

  return `(() => {
    const tous = function* (racine) {
      for (const n of racine.querySelectorAll('*')) {
        yield n;
        if (n.shadowRoot) yield* tous(n.shadowRoot);
      }
    };

    const motif = new RegExp(${JSON.stringify(extrait.motif)});
    const titres = ${extrait.titre ? 'true' : 'false'};
    let choisi = null;
    let plusCourt = Infinity;

    for (const n of tous(document)) {
      if (titres && !/^H[1-4]$/.test(n.tagName)) continue;
      const t = (n.textContent || '').replace(/\\s+/g, ' ').trim();
      if (t.length > 90 || !motif.test(t)) continue;
      const r = n.getBoundingClientRect();
      if (r.height === 0 || r.width === 0) continue;
      // Le plus court des éléments correspondants est le plus profond : c'est
      // le libellé lui-même, et non le bloc qui le contient.
      if (t.length < plusCourt) { plusCourt = t.length; choisi = r; }
    }

    if (!choisi) return null;
    return JSON.stringify({ x: 0, y: choisi.top + scrollY, w: ${LARGEUR}, h: 0 });
  })()`;
}

async function capturer(extrait) {
  await envoyer('Page.navigate', { url: versUrl(extrait.source) });

  for (let essai = 0; essai < 80; essai += 1) {
    const { result } = await envoyer('Runtime.evaluate', {
      expression: `document.readyState === 'complete'
        && (document.querySelector('#root') || document.body).innerText.trim().length > 40`,
      returnByValue: true,
    });
    if (result.value === true) break;
    await pause(250);
  }

  // Le temps des polices et des images encodées dans la page.
  await pause(2000);

  const { result } = await envoyer('Runtime.evaluate', {
    expression: expressionRectangle(extrait),
    returnByValue: true,
  });

  if (!result.value) throw new Error(`${extrait.fichier} : repère introuvable dans la page`);

  const rect = JSON.parse(result.value);
  const clip = extrait.element
    ? { x: rect.x, y: rect.y, width: rect.w, height: rect.h }
    : {
        x: extrait.x ?? 0,
        y: Math.max(0, rect.y - extrait.avant),
        width: extrait.largeur ?? LARGEUR,
        height: extrait.hauteur,
      };

  const { data } = await envoyer('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { ...clip, scale: extrait.echelle ?? 1.5 },
  });

  const chemin = path.join(SORTIE, `${extrait.fichier}.png`);
  await fs.writeFile(chemin, Buffer.from(data, 'base64'));

  const { size } = await fs.stat(chemin);
  console.log(`  ${extrait.fichier}.png — ${Math.round(size / 1024)} Ko`);
}

// ---------------------------------------------------------------------------

const profil = await fs.mkdtemp(path.join(os.tmpdir(), 'edge-livrables-'));
await fs.mkdir(SORTIE, { recursive: true });

const edge = spawn(EDGE, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profil}`,
  '--no-first-run',
  '--disable-gpu',
  '--hide-scrollbars',
  '--allow-file-access-from-files',
  '--force-device-scale-factor=1',
  'about:blank',
], { stdio: 'ignore' });

try {
  let cible = null;
  for (let essai = 0; essai < 60 && !cible; essai += 1) {
    await pause(500);
    try {
      const cibles = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      cible = cibles.find((c) => c.type === 'page');
    } catch { /* le navigateur n'écoute pas encore */ }
  }
  if (!cible) throw new Error('Edge n’a pas ouvert son port de débogage.');

  socket = new WebSocket(cible.webSocketDebuggerUrl);

  socket.addEventListener('message', (evenement) => {
    const message = JSON.parse(evenement.data);
    const attente = attentes.get(message.id);
    if (!attente) return;
    attentes.delete(message.id);
    if (message.error) attente.rejeter(new Error(message.error.message));
    else attente.resoudre(message.result);
  });

  for (const nom of ['close', 'error']) {
    socket.addEventListener(nom, () => {
      for (const [id, attente] of attentes) {
        attentes.delete(id);
        attente.rejeter(new Error(`liaison avec le navigateur ${nom}`));
      }
    });
  }

  await new Promise((r, j) => {
    socket.addEventListener('open', r, { once: true });
    socket.addEventListener('error', j, { once: true });
  });

  await envoyer('Page.enable');
  await envoyer('Runtime.enable');
  await envoyer('Emulation.setDeviceMetricsOverride', {
    width: LARGEUR, height: 1000, deviceScaleFactor: 1, mobile: false,
  });

  for (const extrait of EXTRAITS) {
    try {
      await capturer(extrait);
    } catch (erreur) {
      console.warn(`  ${extrait.fichier} : ${erreur.message}`);
    }
  }

  console.log(`\n${EXTRAITS.length} extraits dans ${SORTIE}`);
} finally {
  socket?.close();
  edge.kill();
  await fs.rm(profil, { recursive: true, force: true }).catch(() => {});
}

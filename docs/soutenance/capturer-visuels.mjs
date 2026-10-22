/**
 * Photographie les visuels de la soutenance.
 *
 * Chaque bloc `.visuel` des pages de `visuels/` devient une image PNG dans
 * `figures/`, nommée d'après son identifiant. La présentation ne contient donc
 * que des images, mais elles se corrigent en modifiant du HTML.
 *
 * SANS DÉPENDANCE : Edge est piloté par le protocole CDP, comme les captures
 * du rapport.
 *
 * Usage : node docs/soutenance/capturer-visuels.mjs
 *         node docs/soutenance/capturer-visuels.mjs --seulement=mcd,etats
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9351;
const SOURCES = ['visuels/infographies.html', 'visuels/diagrammes.html'];
const SORTIE = path.join(import.meta.dirname, 'figures');

/**
 * Densité de rendu.
 *
 * 2 : une infographie large de 1300 pixels en fait 2600, soit environ 170
 * points par pouce une fois posée sur la largeur d'une diapositive. Au-delà,
 * le poids des images fermait la liaison avec le navigateur — c'est la même
 * limite que pour les captures du rapport.
 */
const ECHELLE = 2;

let socket;
let numero = 0;
const attentes = new Map();

function envoyer(method, params = {}) {
  const id = ++numero;
  return new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(() => {
      attentes.delete(id);
      rejeter(new Error(`${method} : aucune réponse après 60 s`));
    }, 60_000);
    attentes.set(id, {
      resoudre: (v) => { clearTimeout(minuterie); resoudre(v); },
      rejeter: (e) => { clearTimeout(minuterie); rejeter(e); },
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const demandes = process.argv
  .find((a) => a.startsWith('--seulement='))
  ?.split('=')[1]
  ?.split(',');

const profil = await fs.mkdtemp(path.join(os.tmpdir(), 'edge-visuels-'));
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
    width: 1500, height: 1000, deviceScaleFactor: 1, mobile: false,
  });

  let total = 0;

  for (const source of SOURCES) {
    const chemin = path.join(import.meta.dirname, source).replace(/\\/g, '/');
    await envoyer('Page.navigate', { url: `file:///${chemin}` });

    for (let essai = 0; essai < 80; essai += 1) {
      const { result } = await envoyer('Runtime.evaluate', {
        expression: `document.readyState === 'complete' && document.querySelectorAll('.visuel').length > 0`,
        returnByValue: true,
      });
      if (result.value === true) break;
      await pause(250);
    }
    await pause(1200);

    const { result } = await envoyer('Runtime.evaluate', {
      expression: `JSON.stringify([...document.querySelectorAll('.visuel')].map((n) => {
        const r = n.getBoundingClientRect();
        return { id: n.id, x: r.left + scrollX, y: r.top + scrollY, l: r.width, h: r.height };
      }))`,
      returnByValue: true,
    });

    for (const bloc of JSON.parse(result.value)) {
      if (demandes && !demandes.includes(bloc.id)) continue;

      const { data } = await envoyer('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        clip: { x: bloc.x, y: bloc.y, width: bloc.l, height: bloc.h, scale: ECHELLE },
      });

      const fichier = path.join(SORTIE, `${bloc.id}.png`);
      await fs.writeFile(fichier, Buffer.from(data, 'base64'));
      const { size } = await fs.stat(fichier);
      console.log(`  ${bloc.id}.png — ${Math.round(bloc.l)}×${Math.round(bloc.h)} — ${Math.round(size / 1024)} Ko`);
      total += 1;
    }
  }

  console.log(`\n${total} visuels dans ${SORTIE}`);
} finally {
  socket?.close();
  edge.kill();
  await fs.rm(profil, { recursive: true, force: true }).catch(() => {});
}

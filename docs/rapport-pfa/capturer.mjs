/**
 * Captures d'écran du rapport de PFA, en niveaux de gris.
 *
 * SANS AUCUNE DÉPENDANCE : Edge est piloté par le protocole CDP, dont Node 24
 * sait parler puisqu'il expose `WebSocket` en global. Installer Playwright
 * pour une quinzaine d'images aurait ajouté une dépendance de plusieurs
 * centaines de mégaoctets à un dépôt qui n'en a pas besoin.
 *
 * LE GRIS VIENT DU NAVIGATEUR, PAS D'UN FILTRE CSS. `setEmulatedVisionDeficiency`
 * avec `achromatopsia` désature au moment de la composition : la mise en page
 * n'en est pas affectée. Un `filter: grayscale(1)` posé sur `html` aurait créé
 * un bloc conteneur et déplacé tout ce qui est positionné.
 *
 * Usage : node docs/rapport-pfa/capturer.mjs
 * Suppose le front sur 5174 et l'API sur 3000 (docker compose -f docker-compose.dev.yml up).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SITE = 'http://127.0.0.1:5174';
const PORT = 9333;
const MOT_DE_PASSE = 'motdepasse-de-demonstration';

const option = (nom) => process.argv.find((a) => a.startsWith(`--${nom}=`))?.split('=')[1];

/**
 * `--sortie=` écrit ailleurs que dans figures/, `--cadre=LxH` impose la même
 * fenêtre de rendu à tous les écrans.
 *
 * LA PRÉSENTATION DE SOUTENANCE A BESOIN D'UN AUTRE CADRAGE que le rapport :
 * trois captures côte à côte sur une diapositive demandent une fenêtre plus
 * étroite, faute de quoi les libellés deviennent illisibles une fois réduits.
 */
const SORTIE = option('sortie')
  ? path.resolve(process.cwd(), option('sortie'))
  : path.join(import.meta.dirname, 'figures');

const cadre = option('cadre')?.split('x').map(Number);

/** Largeur de rendu : celle d'un portable, la plus proche d'une lecture réelle. */
const LARGEUR = cadre?.[0] ?? 1440;
const HAUTEUR = cadre?.[1] ?? 900;

/**
 * Facteur de densité des captures.
 *
 * 1,5 ET NON 2, et ce n'est pas un compromis de qualité : à 1,5 une capture
 * occupe 2160 pixels de large, soit environ 350 points par pouce une fois
 * posée sur 15 cm dans le rapport — au-delà de ce que l'impression restitue.
 *
 * C'EST SURTOUT UNE CONTRAINTE DE LIAISON. Le protocole rend l'image encodée
 * en base64 dans un message, et au-delà d'une certaine taille la liaison se
 * ferme : les pages publiques, riches en photographies, dépassaient ce seuil
 * une fois passées en couleurs. Le symptôme était un arrêt silencieux du
 * script après la dernière image réussie.
 */
const ECHELLE = 1.5;

/**
 * Les écrans du rapport, dans l'ordre où ils y apparaissent.
 *
 * `compte` nul : page publique, aucune session. Sinon le script se connecte
 * avec ce compte avant de capturer, et ne se reconnecte que lorsque le compte
 * change — une ouverture de session par page serait trois fois plus lente.
 */
const ECRANS = [
  { fichier: 'public-accueil', url: '/', compte: null, hauteur: 1500 },
  { fichier: 'public-resultats', url: '/etablissements?ville=casablanca', compte: null, hauteur: 1300 },
  { fichier: 'public-fiche', url: null, compte: null, hauteur: 1400, fiche: true },
  { fichier: 'public-inscription', url: '/inscription-etablissement', compte: null, hauteur: 1500 },

  { fichier: 'admin-tableau-de-bord', url: '/admin', compte: 'direction@ecoles360.com', hauteur: 1400 },
  { fichier: 'admin-etablissements', url: '/admin/etablissements', compte: 'direction@ecoles360.com' },
  { fichier: 'admin-crm', url: '/admin/crm', compte: 'direction@ecoles360.com', hauteur: 1200 },
  { fichier: 'admin-commerciaux', url: '/admin/commerciaux', compte: 'direction@ecoles360.com', hauteur: 1100 },
  // Hauteur plus courte que les autres écrans : elle cadre deux comptes
  // complets. Au-delà, la figure du rapport coupait un troisième compte en
  // plein milieu de ses permissions.
  { fichier: 'admin-secretariat', url: '/admin/secretariat', compte: 'direction@ecoles360.com', hauteur: 880 },
  { fichier: 'admin-journal', url: '/admin/journal', compte: 'direction@ecoles360.com' },

  { fichier: 'secretariat-demandes', url: '/admin/demandes', compte: 'sara.s@ecoles360.com', hauteur: 1000 },

  { fichier: 'espace-tableau-de-bord', url: '/espace', compte: 'contact@almassira.ma', hauteur: 1300 },
  { fichier: 'espace-fiche', url: '/espace/fiche', compte: 'contact@almassira.ma', hauteur: 1200 },

  { fichier: 'commercial-tableau-de-bord', url: '/commercial', compte: 'younes.c@ecoles360.com', hauteur: 1200 },
];

// ---------------------------------------------------------------------------
//  Client CDP minimal
// ---------------------------------------------------------------------------

let socket;
let numero = 0;
const attentes = new Map();

/**
 * UNE COMMANDE SANS RÉPONSE DOIT ÉCHOUER, PAS ATTENDRE. Sans ce délai, une
 * capture trop lourde pour la liaison laissait le script suspendu
 * indéfiniment : on ne voyait qu'un arrêt silencieux après la dernière image
 * réussie, sans savoir laquelle avait échoué ni pourquoi.
 */
const DELAI_COMMANDE = 60_000;

function envoyer(method, params = {}, sessionId) {
  const id = ++numero;

  return new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(() => {
      attentes.delete(id);
      rejeter(new Error(`${method} : aucune réponse après ${DELAI_COMMANDE / 1000} s`));
    }, DELAI_COMMANDE);

    attentes.set(id, {
      resoudre: (valeur) => {
        clearTimeout(minuterie);
        resoudre(valeur);
      },
      rejeter: (erreur) => {
        clearTimeout(minuterie);
        rejeter(erreur);
      },
    });

    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
}

const pause = (ms) => new Promise((resoudre) => setTimeout(resoudre, ms));

/** Attend que la page ait fini de charger ET que React ait rendu son contenu. */
async function attendreRendu(session, selecteur = 'main, [data-rendu], body') {
  for (let essai = 0; essai < 60; essai += 1) {
    const { result } = await envoyer(
      'Runtime.evaluate',
      {
        expression: `(() => {
          if (document.readyState !== 'complete') return false;
          const racine = document.querySelector('#root') || document.body;
          return racine.innerText.trim().length > 40;
        })()`,
        returnByValue: true,
      },
      session,
    );

    if (result.value === true) {
      // Le temps des polices, des images et des requêtes différées.
      await pause(1200);
      return;
    }

    await pause(250);
  }

  console.warn(`  rendu non confirmé (${selecteur})`);
}

async function allerA(session, url) {
  await envoyer('Page.navigate', { url }, session);
  await attendreRendu(session);
}

/**
 * Ouvre une session dans le navigateur piloté.
 *
 * PASSE PAR LE FORMULAIRE, pas par un cookie fabriqué : c'est le même chemin
 * qu'un utilisateur, et les captures montrent donc ce qu'il verrait.
 */
async function connecter(session, email) {
  await allerA(session, `${SITE}/connexion`);

  const { result } = await envoyer(
    'Runtime.evaluate',
    {
      expression: `(async () => {
        const poser = (champ, valeur) => {
          const proto = Object.getPrototypeOf(champ);
          Object.getOwnPropertyDescriptor(proto, 'value').set.call(champ, valeur);
          champ.dispatchEvent(new Event('input', { bubbles: true }));
        };

        const courriel = document.querySelector('input[type=email]');
        const secret = document.querySelector('input[type=password]');
        if (!courriel || !secret) return 'formulaire introuvable';

        poser(courriel, ${JSON.stringify(email)});
        poser(secret, ${JSON.stringify(MOT_DE_PASSE)});

        const bouton = [...document.querySelectorAll('button')]
          .find((b) => b.textContent.trim().startsWith('Se connecter'));
        if (!bouton) return 'bouton introuvable';

        bouton.click();
        return 'ok';
      })()`,
      awaitPromise: true,
      returnByValue: true,
    },
    session,
  );

  if (result.value !== 'ok') throw new Error(`Connexion ${email} : ${result.value}`);

  // La connexion recharge la page entière (`window.location.href`).
  await pause(2500);
  await attendreRendu(session);

  /**
   * LA SESSION EST VÉRIFIÉE, PAS SUPPOSÉE. Sans ce contrôle, un compte absent
   * de la base laissait le navigateur sur l'écran de connexion et le script
   * capturait ce formulaire en croyant photographier un back-office — l'erreur
   * ne se voyait qu'en ouvrant les images une à une.
   */
  const { result: session_ouverte } = await envoyer(
    'Runtime.evaluate',
    {
      expression: `fetch('/api/v1/auth/me', { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => c?.data?.email ?? null)
        .catch(() => null)`,
      awaitPromise: true,
      returnByValue: true,
    },
    session,
  );

  if (session_ouverte.value !== email) {
    throw new Error(
      `Connexion ${email} : aucune session ouverte (compte absent ou mot de passe changé).`,
    );
  }
}

async function deconnecter(session) {
  await envoyer(
    'Runtime.evaluate',
    {
      expression: `(async () => {
        try {
          const jeton = document.cookie.match(/(?:^|; )csrf=([^;]+)/)?.[1] ?? '';
          await fetch('/api/v1/auth/logout', {
            method: 'POST',
            credentials: 'include',
            headers: { 'x-csrf-token': decodeURIComponent(jeton) },
          });
        } catch {}
        return 'ok';
      })()`,
      awaitPromise: true,
      returnByValue: true,
    },
    session,
  );

  await envoyer('Network.clearBrowserCookies', {}, session);
}

/** Le slug d'une fiche publiée, pour illustrer la page profil. */
async function slugPublie() {
  const reponse = await fetch(`${SITE}/api/v1/etablissements?page=1`);
  const corps = await reponse.json();

  return corps.data?.[0]?.slug ?? null;
}

async function capturer(session, ecran) {
  await envoyer(
    'Emulation.setDeviceMetricsOverride',
    {
      width: LARGEUR,
      height: cadre ? HAUTEUR : ecran.hauteur ?? HAUTEUR,
      deviceScaleFactor: ECHELLE,
      mobile: false,
    },
    session,
  );

  await allerA(session, `${SITE}${ecran.url}`);

  const { data } = await envoyer(
    'Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: false },
    session,
  );

  const chemin = path.join(SORTIE, `${ecran.fichier}.png`);
  await fs.writeFile(chemin, Buffer.from(data, 'base64'));

  const { size } = await fs.stat(chemin);
  console.log(`  ${ecran.fichier}.png — ${Math.round(size / 1024)} Ko`);
}

// ---------------------------------------------------------------------------
//  Déroulé
// ---------------------------------------------------------------------------

const profil = await fs.mkdtemp(path.join(os.tmpdir(), 'edge-capture-'));
await fs.mkdir(SORTIE, { recursive: true });

const edge = spawn(
  EDGE,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profil}`,
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    'about:blank',
  ],
  { stdio: 'ignore', detached: false },
);

try {
  let cible = null;

  for (let essai = 0; essai < 60 && !cible; essai += 1) {
    await pause(500);
    try {
      const reponse = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const cibles = await reponse.json();
      cible = cibles.find((c) => c.type === 'page');
    } catch {
      /* le navigateur n'écoute pas encore */
    }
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

  // Une liaison coupée doit interrompre les commandes en vol plutôt que les
  // laisser attendre leur délai une à une.
  for (const evenement of ['close', 'error']) {
    socket.addEventListener(evenement, () => {
      for (const [id, attente] of attentes) {
        attentes.delete(id);
        attente.rejeter(new Error(`liaison avec le navigateur ${evenement}`));
      }
    });
  }

  await new Promise((resoudre, rejeter) => {
    socket.addEventListener('open', resoudre, { once: true });
    socket.addEventListener('error', rejeter, { once: true });
  });

  const session = undefined;

  await envoyer('Page.enable', {}, session);
  await envoyer('Runtime.enable', {}, session);
  await envoyer('Network.enable', {}, session);

  /**
   * EN COULEURS PAR DÉFAUT depuis le 20 octobre 2026, à la demande du client.
   * Le rapport était d'abord entièrement en noir et blanc ; les captures ont
   * donc été reprises telles que le navigateur les rend.
   *
   * `node capturer.mjs --gris` rétablit les niveaux de gris. La désaturation
   * se fait alors au niveau du compositeur et non par une règle CSS : un
   * `filter` posé sur `html` créerait un bloc conteneur et déplacerait tout ce
   * qui est positionné.
   */
  if (process.argv.includes('--gris')) {
    await envoyer('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' }, session);
  }

  const slug = await slugPublie();
  let connecteComme = null;

  /**
   * `--seulement nom[,nom]` ne reprend que les écrans nommés.
   *
   * Reprendre les quatorze captures pour corriger le cadrage d'une seule
   * faisait perdre plusieurs minutes et réécrivait des images satisfaisantes.
   */
  const demandes = process.argv
    .find((a) => a.startsWith('--seulement='))
    ?.split('=')[1]
    ?.split(',');

  const aFaire = demandes ? ECRANS.filter((e) => demandes.includes(e.fichier)) : ECRANS;

  for (const ecran of aFaire) {
    if (ecran.fiche) {
      if (!slug) {
        console.warn('  public-fiche : aucune fiche publiée, capture ignorée');
        continue;
      }
      ecran.url = `/etablissements/${slug}`;
    }

    if (ecran.compte !== connecteComme) {
      if (connecteComme) await deconnecter(session);
      if (ecran.compte) await connecter(session, ecran.compte);
      connecteComme = ecran.compte;
    }

    await capturer(session, ecran);
  }

  console.log(`\n${aFaire.length} écrans dans ${SORTIE}`);
} finally {
  socket?.close();
  edge.kill();
  await fs.rm(profil, { recursive: true, force: true }).catch(() => {});
}

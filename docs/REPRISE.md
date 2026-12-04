# Reprise — où le travail s'est arrêté

*Dernière mise à jour : 4 décembre 2026.*

Ce fichier est écrit pour la **session suivante**, quelle qu'elle soit. Il dit
l'état exact, ce qui vient ensuite, et les pièges que l'on ne devine pas en
lisant le code.

À tenir à jour à chaque arrêt : un document de reprise périmé est pire que
pas de document, parce qu'on le croit.

---

## L'état, en cinq lignes

| | |
|---|---|
| Branche | **`docs/reprise-apres-fusion`**, en avance de **18 commits sur `origin/main`** — voir l'avertissement ci-dessous |
| Tests | **456 verts, 24 suites** — exécutés en conteneur le 4 décembre 2026, 6 min 18 s |
| Types et lint | **zéro erreur, zéro avertissement** sur l'API comme sur l'interface |
| Arbre | propre, rien en cours |
| Migrations | **24**, toutes appliquées en `ecoles360_dev` et `ecoles360_test` |
| Écrans | **37 complets · 7 partiels · 1 restant** sur 45 (`INVENTAIRE-MAQUETTE.md`) |

⛔ **CES DIX-HUIT COMMITS N'EXISTENT QUE SUR CE POSTE.** `origin/main` est
resté à `0d275af`, celui du 11 octobre. Tout ce qui a suivi — le modèle du
secrétariat, le paiement à la vue, la prise d'inscription par le premier
commercial, le rapport de stage et la présentation de soutenance — n'est sauvé
nulle part ailleurs. Un disque qui lâche les emporte. **C'est la première chose
à régler en reprenant.**

✅ **La chaîne de publication est entièrement prouvée.** L'exécution sur `main`
qui a suivi la fusion a passé les trois jobs, `images` compris : construction,
authentification `ghcr.io`, poussée et nommage. Les deux images portent le SHA
`0d275af`. Le tag d'essai `v0.0.0-essai-images` et ses versions ont été retirés
du dépôt et des paquets.

**Reste non prouvé : le TIRAGE depuis un serveur** — voir le blocage GHCR plus
bas. Publier marche ; tirer échouera tant que la question de l'accès au
registre n'est pas tranchée.

---

## Première commande à lancer

```bash
node scripts/tester.mjs
```

Elle joue les 411 tests **dans le conteneur `api`**. Si le conteneur ne tourne
pas, le script le dit et donne la commande. Compter environ six minutes.

**Ne pas utiliser la commande du livrable 13 depuis Windows** sans savoir
pourquoi : elle joint MySQL par le relais de port de Docker Desktop, qui perd
une connexion de loin en loin sur une suite complète. Le symptôme est un
`Can't reach database server at 127.0.0.1:3306` au milieu d'une exécution,
**alors que MySQL n'a rien eu**. Voir B-58 au backlog.

---

## Ce qui a été fait, et qui ne demande plus rien : les images Docker

**Le job `images` existe déjà** dans `.github/workflows/ci.yml` (commit
`fd96269`) : il construit `ecoles360-api` et `ecoles360-web`, les pousse sur
ghcr.io avec `GITHUB_TOKEN` et `packages: write`, après `api` et `web`, sur
`main` et les tags `v*`. Ce que cette section annonçait comme manquant ne
l'était pas.

**Ce qui manquait réellement, et qui est corrigé :** le déclencheur `push` ne
listait pas `tags: ['v*']`, donc la condition `refs/tags/v` du job ne pouvait
jamais être vraie.

**Étiquetage : deux étiquettes sur un tag Git, une seule sur `main`.**

Le **SHA** est celle du livrable 14, et elle est publiée dans tous les cas :
son `deploy.sh` fait `SHA="$1"` puis `TAG=$SHA`, et le retour arrière s'écrit
`./deploy.sh <sha-precedent>`. Elle désigne un commit sans ambiguïté et ne
bouge jamais.

Le **tag de version** (`v1.0.0`) s'y ajoute depuis le 10 octobre 2026, à la
demande du client : déployer en écrivant `TAG=v1.0.0` dans `.env.prod` se
relit mieux qu'un SHA de quarante caractères. Les deux cohabitent, le SHA
reste la référence du livrable.

**Sur un tag Git seulement, et c'est le point délicat.** Sur une poussée vers
`main`, `github.ref_name` vaut « main » : on publierait `ecoles360-api:main`,
une étiquette FLOTTANTE dont le contenu change à chaque fusion — ce que le
livrable écarte en interdisant `:latest`. Deux déploiements du même « main »
ne donneraient pas la même image, et un retour arrière ne voudrait plus rien
dire.

**Le propriétaire du dépôt passe en minuscules** avant d'entrer dans le nom
d'image. ghcr.io refuse les majuscules et `github.repository_owner` rend le
nom tel qu'il est écrit : cela passe aujourd'hui — `youssefameziane2-arch`
n'en porte aucune — et casserait sous une organisation qui en porte, avec une
erreur qu'on ne verrait qu'à ce moment-là. C'est le seul écart assumé avec
l'extrait verbatim du livrable 14 §3.

### ✅ Le job est prouvé — tag `v0.0.0-essai-images`, 10 octobre 2026

Les trois jobs sont sortis verts sur un **tag jetable posé sur `b6fd7a9`**, la
tête de la branche. Rien n'a été fusionné pour l'obtenir : `api` et `web`
n'ont aucune condition et tournent sur une poussée de tag, et `images` se
déclenche sur `refs/tags/v*` autant que sur `main`. Un échec aurait porté sur
le tag, pas sur `main` — que `CLAUDE.md` veut toujours vert.

Ce que cette exécution établit, et qu'aucune autre n'aurait établi :

| | |
|---|---|
| Construction | les deux `Dockerfile` tiennent avec le contexte à la racine ; l'image API porte `dist/main.js` et le moteur Prisma `linux-musl` *(déjà vérifié en local auparavant)* |
| Authentification | `GITHUB_TOKEN` ouvre bien la poussée sur ghcr.io |
| Nom d'image | le propriétaire en minuscules sort correct |
| **Les DEUX étiquettes ensemble** | le SHA **et** `v0.0.0-essai-images`, sur chacune des deux images |

**La double étiquette est le point.** C'est le seul cas de figure qui exerce
le code ajouté le 10 octobre : sur `main`, une seule sortirait. **La chaîne
qui servira à `v1.0.0` a donc été répétée en vrai**, pas seulement relue.

Reste non prouvé : **le tirage depuis le VPS** — voir le blocage GHCR plus
bas, qui ne se jouera qu'au premier déploiement.

⚠️ **ET UNE PULL REQUEST VERTE NE LE PROUVERA PAS.** Sa condition est
`github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v')` ;
sur une PR, `github.ref` vaut `refs/pull/<n>/merge`, donc **le job est sauté**.
GitHub affiche un « skipped » qui ne se distingue pas d'un succès dans le
bandeau vert de la PR.

C'est une exception à ce que pose `CLAUDE.md` — « une PR verte vaut preuve
d'exécution ». Elle vaut pour `api` et `web`, qui tournent bien sur chaque PR ;
**elle ne vaut pas pour `images`**. L'avertissement garde tout son sens
maintenant que le job est prouvé par ailleurs : la PR continuera d'afficher
« skipped », et il ne faudra pas y lire une régression.

### Refaire la preuve, le jour où ce job change

La recette tient en deux lignes, et elle resservira à chaque modification du
job `images` :

```bash
git tag v0.0.0-essai-images <sha> && git push origin v0.0.0-essai-images
git push --delete origin v0.0.0-essai-images && git tag -d v0.0.0-essai-images
```

### 🧹 Reste à faire à la main : les deux paquets d'essai

⚠️ **Supprimer le tag Git n'efface pas les images publiées.** Le tag
`v0.0.0-essai-images` a été retiré du dépôt, local et distant, le 10 octobre
2026 — **mais les images, elles, sont toujours sur ghcr.io.**

Les deux paquets `ecoles360-api` et `ecoles360-web` portent encore cette
étiquette dans *Settings → Packages*. La suppression est séparée et se fait
**à la main**, paquet par paquet, depuis l'interface GitHub.

Rien ne presse — ils sont privés, personne ne les voit. Mais **une étiquette
d'essai laissée à côté des vraies versions finit par être déployée** : elle
ressemble à une version, elle se trie avec les versions, et le jour d'un
déploiement pressé elle ne se distingue pas de `v1.0.0`. À nettoyer avant la
première vraie publication.

### ⛔ Le serveur ne pourra pas tirer les images en l'état

**GHCR crée tout nouveau paquet en PRIVÉ.** Le `deploy.sh` du livrable 14 fait
un `docker compose pull` nu, sans `docker login` : sur le VPS, il recevra un
refus d'authentification, et le déploiement s'arrêtera là. Le livrable ne
traite nulle part l'accès au registre au moment du tirage — **c'est un trou du
livrable, pas seulement du code.**

Publier marchera (la CI s'authentifie avec `GITHUB_TOKEN`). C'est **tirer**
qui échouera.

Deux issues, et le choix n'est pas que technique :

| | Ce que cela implique |
|---|---|
| **Rendre les paquets publics** | *Package settings → Change visibility*. Simple, rien à installer sur le VPS. Mais **les images deviennent lisibles par tout internet** : le code compilé de l'API et du front d'un produit payant, téléchargeable par n'importe qui, concurrents compris. |
| **Authentifier le VPS** *(recommandé)* | `docker login ghcr.io` avec un jeton portant `read:packages`, posé une fois sur la machine. Les images restent privées. Coût : un secret de plus à gérer et à faire tourner, et une étape que `deploy.sh` doit documenter. |

**Préférence du client (10 octobre 2026) : authentifier le VPS.** Son argument
vaut d'être retenu : **l'image API porte le code serveur, quand l'image web ne
contient que ce qui est déjà servi aux visiteurs.** Les deux n'ont pas la même
valeur de secret, et c'est l'API qui justifie à elle seule de garder le
registre fermé.

⏳ **Le vrai risque n'est pas la fuite, c'est l'expiration du jeton.** Le jour
où il expire, `docker compose pull` échoue sur le VPS — pendant un
déploiement, souvent un correctif urgent, avec un message d'authentification
qu'on prend d'abord pour une panne de registre. **Inscrire la date
d'expiration dans la procédure de déploiement**, pas seulement dans la tête de
celui qui a créé le jeton.

**La décision finale reste ouverte** : elle ne se joue qu'au premier
déploiement, quand le VPS existera et que le coût réel de chaque option se
verra. Préparer les deux. Détail en B-59.

**Entrées de backlog liées — et elles ne se prennent pas de la même façon.**

- **B-04** (lockfile dans les Dockerfiles de production) est **`à arbitrer`** :
  une décision du client est attendue. Le lockfile racine est déjà copié dans
  les deux Dockerfiles ; reste à ratifier la proposition.
- **B-10** (jobs CI `web`, `images`, `e2e`) est **`planifié`**, donc **se
  prend librement** — `CLAUDE.md` est explicite : « `à faire` et `planifié` se
  prennent librement ; ce qui manque est du travail, pas un arbitrage ». Reste
  `e2e`, qui suppose un staging déployé.

*(Une version antérieure de ce document rangeait B-10 parmi les entrées à
arbitrer. C'était faux, et ce genre d'erreur coûte cher dans les deux sens :
on soumet au client ce qu'on pouvait faire, ou l'on tranche ce qui ne nous
appartient pas. Le statut se lit dans l'entrée, pas de mémoire.)*

Ensuite seulement : le déploiement lui-même, qui demande un serveur.

---

## Un piège de la base de démonstration

**Les essais gratuits du jeu de démonstration vieillissent, et depuis la
décision du 4 décembre ils masquent les fiches.** Semés avec trente jours
d'échéance, ils expirent ; une fois expirés, plus rien ne paie la visibilité et
la fiche bascule sur l'écran de mise à jour. Dix fiches sur treize étaient dans
ce cas le 4 décembre.

Le seeder ne les rafraîchit pas : il crée en `upsert` avec `update: {}`, pour
ne jamais réécrire une décision de gestion prise après coup. C'est le bon choix
pour un paramètre, discutable pour une donnée de démonstration.

En attendant un arbitrage, les prolonger à la main :

```sql
UPDATE abonnements SET echeance = DATE_ADD(CURDATE(), INTERVAL 30 DAY)
WHERE statut IN ('actif','essai') AND echeance < CURDATE();
```

---

## Ce qui s'est passé depuis le 10 octobre

Dix-huit commits, dans cet ordre. Aucun n'est poussé.

**Le modèle du secrétariat a été corrigé, et c'est la plus lourde des reprises.**
Il était conçu comme l'employé d'un établissement, rattaché à sa fiche ; le
client a tranché l'inverse : c'est le personnel du site, et une permission vaut
pour tout le catalogue. La correction a traversé toutes les couches —
`etablissement_rattache_id` retiré du modèle, `PorteeEspaceGuard` et son
décorateur supprimés, quatorze routes du back-office ouvertes au secrétariat
sous condition de portée, un écran `DemandesAdmin` créé parce que la permission
« demandes de contact » n'ouvrait plus rien.

**Le paiement à la vue existe** (`paiements-vue.service.ts`), avec son plafond
mensuel sous verrou de ligne, son report de contrat idempotent et sa
numérotation de facture. **La commission se négocie par personne**
(`commission.ts`), avec un taux propre à chaque commercial et un repli sur le
paramètre global.

**Les planchers de tarification sont semés à zéro, et ce n'est pas un oubli** —
leurs montants appartiennent au client. Les avoir semés à 1 800 MAD avait fait
échouer six tests, ce qui était le symptôme d'une règle inventée.

**Le rapport de stage** (`docs/rapport-pfa/`) et **la présentation de
soutenance** (`docs/soutenance/`) sont complets : sources, figures, discours
minuté et questions du jury. Les deux se régénèrent par script.

---

## Ce qui vient ensuite

**Première chose : pousser.** Dix-huit commits n'existent que sur ce poste.

Ensuite, **rien de technique** : il n'y a plus de tâche non bloquée dans ce
projet. Le code est éprouvé par l'intégration continue, et les images se
publient à la demande.

Tout ce qui reste attend une décision ou un contenu du client — voir la section
suivante. Dans l'ordre de ce qui fait gagner le plus de temps :

1. **La déclaration CNDP.** C'est le seul délai que personne ne peut
   raccourcir, et il commande la politique de confidentialité, les mentions
   légales, et par ricochet le reçu de facture. Si elle n'est pas lancée,
   c'est elle qui fixera la date de mise en ligne, pas le code.
2. **Les quatre définitions** — quelques minutes de réponse, trois à quatre
   jours de travail débloqués.
3. **Le compte SMTP** — cinq lignes dans `.env`, rien à développer.
4. **Un serveur**, et la décision B-59 sur l'accès au registre.

NE PAS COMBLER CES TROUS EN INVENTANT. Une règle inventée compile, passe les
tests, et ne se découvre qu'à la recette.

---

## Ce qui est bloqué, et sur qui

Tous les écrans partiels attendent **le client**, pas du code. Ne pas combler
ces trous en inventant : une règle inventée compile, passe les tests, et ne se
découvre qu'à la recette.

### Contenus à fournir

| Quoi | Où |
|---|---|
| Raison sociale, RC/ICE, directeur de publication, hébergeur | mentions légales — 4 `[À COMPLÉTER]` |
| **Numéro de déclaration CNDP** | confidentialité — démarche administrative, délai propre |
| Image de l'histoire, carte, réseaux sociaux d'écoles360 | page À propos |
| Témoignages de directeurs, FAQ dédiée | page Inscription |
| Adresse expéditrice + 4 réglages SMTP | `.env` — voir plus bas |

**Le reçu de facture est bloqué par les mentions légales** : il doit les
porter. C'est le dernier manque de « Abonnement & facturation ».

### Définitions à trancher

| Question | Pourquoi personne ne peut y répondre à la place du client |
|---|---|
| Qu'est-ce qu'une « visite du site » ? | Session, visiteur unique du jour ou page vue : facteur dix d'écart, et la RG12 facture à la vue |
| « Taux de contact » (espace établissement) | Numérateur et dénominateur indéfinis ; aucun rapport des chiffres de la maquette ne donne son 1,5 % |
| Écran Statistiques du commercial | La maquette y remet les chiffres d'une fiche ; ce qu'un commercial doit y lire n'est écrit nulle part |
| Transfert de dossier entre commerciaux | Défini nulle part |

---

## L'envoi d'e-mail : construit, éteint

Six messages existent et sont branchés. **Rien ne reste à développer.**

Le service se déclare **éteint** tant que les cinq variables ne sont pas
toutes renseignées, le dit une fois au démarrage, et refuse chaque envoi sans
jamais lever. C'est ce qui permet aux 411 tests de tourner sans serveur de
messagerie.

Pour l'allumer, décommenter dans `.env` et redémarrer :

```
SMTP_HOST= SMTP_PORT= SMTP_USER= SMTP_PASSWORD= MAIL_FROM=
```

**Le mot de passe ne passe ni par le dépôt ni par une conversation** : le
client l'écrit lui-même dans `.env`, qui est ignoré par Git.

Ce qui part : avis à modérer, modification de fiche à valider, échéance
d'abonnement, demande de contact, plafond de vues, réinitialisation de mot de
passe, et **inscription d'une école** (le seul événement commercial, longtemps
silencieux — B-46).

---

## Pièges de ce poste, vérifiés

**Le conteneur garde ses propres dépendances.** Après un changement de
`api/package.json`, il ne voit pas le nouveau paquet. La procédure est dans
`docker-compose.dev.yml`, et elle marche telle quelle :

```bash
docker compose -f docker-compose.dev.yml exec api \
  sh -c "cd /app && corepack pnpm install --filter @ecoles360/api"
docker compose -f docker-compose.dev.yml restart api
```

Le redémarrage compte : `tsc --watch` met en cache ses échecs de résolution.

**Après une migration d'énumération**, le conteneur garde son ancien client
Prisma et répond 422 « validation échouée » sur une valeur pourtant valide.
`docker compose -f docker-compose.dev.yml restart api`.

**`prisma generate` échoue en `EPERM`** si un processus tient le moteur de
requête — typiquement un Jest resté suspendu ou le planificateur. Les
terminer, puis régénérer.

**Le shell mange les accents graves et les échappements** dans `node -e` et
les heredocs. Pour tout ce qui contient des accents graves, des accents ou des
expressions régulières : passer par les outils d'édition de fichier, pas par
le shell. L'erreur s'est produite quatre fois dans une seule session, et elle
est silencieuse — le commentaire sort vidé de sa substance.

**Ne jamais faire `docker compose … down -v`** : cela détruit `mysql_data` et
`storage`, donc toute la base de développement et les photos des fiches.

**Serveurs de développement :** Vite sur **5174** (5173 est tenu par un
processus resté en place), API dans Docker sur **3000**. Comptes de
démonstration dans `docs/DEMARRER.md` — jamais sur l'écran de connexion.

---

## Discipline de ce projet

Trois choses qui ne se devinent pas, et que `CLAUDE.md` pose déjà — rappelées
ici parce qu'elles ont chacune coûté une correction :

**L'inventaire de la maquette se périme.** Il s'est contredit **douze fois**,
dont deux fois dans la même session : une ligne annonçant un écran à faire
quand une autre le disait fait. **Vérifier dans le code avant de construire ce
qu'il déclare manquant.** La douzième fois, le calendrier commercial existait
déjà et fonctionnait.

**La base de test n'est pas remise à zéro.** Écrire des invariants ou
fabriquer sa propre donnée ; jamais `toBe(3)` sur un comptage global. Et
nettoyer derrière soi — y compris dans `ecoles360_dev` après une vérification
au navigateur.

**Les commentaires disent POURQUOI.** Ce qui casserait si l'on faisait
autrement, pas ce que fait le code.

---

## Résidus connus, non traités

Cinq établissements de test polluent la base de **développement** —
`testing`, `j2hb`, `j2hbb`, `École Facturation 1791309525`, `École Démo
Abonnement`. Ils apparaissent dans le classement et les factures à l'écran.
Deux portent des factures payées : les supprimer cascade sur des lignes
financières. **Demander avant d'y toucher.**

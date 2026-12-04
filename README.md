# écoles360

Annuaire web des établissements scolaires privés au Maroc. Les parents
cherchent, comparent et contactent **gratuitement, sans compte** ; les
établissements sont les clients et achètent leur visibilité.

La conception est **terminée et figée** : les seize livrables de
[`docs/`](docs/README.md) font office de cahier des charges. Le code les
traduit, il ne les redéfinit pas.

---

## Où en est le projet

*Chiffres mesurés le 4 décembre 2026, pas recopiés.*

| | |
|---|---|
| Tests | **451 verts, 24 suites** — exécutés en conteneur contre MySQL 8 et Redis 7 réels |
| Types et lint | **zéro erreur, zéro avertissement**, sur l'API comme sur l'interface |
| Écrans | **37 complets · 7 partiels · 1 restant** sur 45 ([`INVENTAIRE-MAQUETTE.md`](docs/INVENTAIRE-MAQUETTE.md)) |
| Modèle de données | **33 entités**, 23 migrations appliquées |
| Interface de programmation | **135 routes**, 18 modules fonctionnels |
| Système de design | 44 composants réutilisables |

**La chaîne complète fonctionne de bout en bout.** Un établissement peut être
démarché depuis le module de relation client, qualifié, référencé, facturé puis
publié ; une famille peut le trouver, consulter sa fiche, le contacter et
l'évaluer ; l'exploitant peut piloter, modérer, facturer et conserver la trace
de chaque décision.

**Ce qui reste n'est pas du code.** Les sept écrans partiels et le dernier
écran attendent une décision ou un contenu du client — montants des planchers
de tarification, définition de deux indicateurs, mentions légales de
l'entreprise, compte d'envoi de courriel, fichier d'alimentation du catalogue.
Le détail est dans [`docs/REPRISE.md`](docs/REPRISE.md). Ces trous ne sont pas
comblés en inventant : une règle de gestion plausible et fausse compile, passe
les 451 tests, et ne se découvre qu'à la recette.

---

## Les quatre espaces

| Espace | Qui s'en sert | Ce qu'il permet |
|---|---|---|
| **Site public** | Les familles, sans compte | Chercher par type et par ville, comparer des fiches normalisées, lire des avis modérés, contacter l'école par téléphone, messagerie ou formulaire |
| **Espace établissement** | L'école cliente | Proposer des modifications de sa fiche, répondre aux avis, suivre ses demandes, son audience et sa facturation |
| **Espace commercial** | Les conseillers | Portefeuille de prospects, relances datées, reprise des inscriptions en cours, commissions |
| **Back-office** | L'administration et le secrétariat | Publier, modérer, gérer comptes et permissions, facturer, encaisser, consulter le journal d'audit |

**L'établissement propose, l'administration publie** (RG20) : aucune écriture
directe sur une fiche publique. **Aucune publication sans abonnement encaissé**
(RG14). **Le journal d'audit est en lecture seule** (RG26) : aucune route
d'écriture ni de suppression n'existe.

---

## Démarrer

Prérequis : **Docker**, et `corepack` pour pnpm.

```bash
cp .env.example .env
```

```bash
docker compose -f docker-compose.dev.yml up -d
```

```bash
corepack pnpm --filter @ecoles360/web dev
```

Au bout d'une minute :

| Adresse | Attendu |
|---|---|
| <http://localhost:5173> | Le site public |
| <http://localhost:3000/api/v1/health> | `200` — MySQL et Redis répondent |
| <http://localhost:3000/api/docs> | Documentation OpenAPI 3 |

`.env.example` est commenté ligne à ligne ; aucune valeur n'y est un vrai
secret, et `.env` est ignoré par git.

### Les comptes du jeu de démonstration

Semés par `demo.seeder.ts`. Le mot de passe est celui du repli du seeder tant
que les variables `SEED_*_PASSWORD` ne sont pas renseignées.

| Rôle | Identifiant |
|---|---|
| Parent | aucun compte — tout le parcours public se fait sans inscription |
| Établissement | `contact@almassira.ma` |
| Secrétariat | `sara.s@ecoles360.com` |
| Commercial | `younes.c@ecoles360.com` |
| Administration | `direction@ecoles360.com` |

---

## Les tests

```bash
node scripts/tester.mjs
```

**Dans le conteneur, pas depuis Windows.** Le script joue la suite à
l'intérieur du réseau Docker, où MySQL et Redis se joignent par leur nom de
service. Compter environ six minutes.

La commande du livrable 13 fonctionne toujours, mais elle joint MySQL par le
relais de port de Docker Desktop, qui perd une connexion de loin en loin sur
une suite complète — le symptôme est un `Can't reach database server` au milieu
d'une exécution, alors que MySQL n'a rien eu. Voir B-58 au backlog.

Les tests exigent une **MySQL 8 et une Redis 7 réelles, jamais SQLite**
(livrable 13 §1), parce que les transactions, les contraintes d'unicité et les
verrous de ligne n'existent que sur le vrai moteur — et que c'est précisément
sur eux que reposent les invariants du produit. Redis **base 15**, réservée aux
tests.

Avant de proposer quoi que ce soit :

```bash
corepack pnpm --filter @ecoles360/api exec tsc --noEmit
```

```bash
corepack pnpm --filter @ecoles360/api exec eslint "{src,test}/**/*.ts" --max-warnings 0
```

```bash
corepack pnpm --filter @ecoles360/web exec tsc --noEmit
```

```bash
corepack pnpm --filter @ecoles360/web exec eslint "src/**/*.{ts,tsx}" --max-warnings 0
```

---

## Arborescence

```
ecoles360/
├── api/                         NestJS 10 · Prisma 5 · MySQL 8 · Redis 7
│   ├── src/modules/<domaine>/   18 modules fonctionnels
│   ├── src/common/              gardes · filtres · intercepteurs · décorateurs
│   ├── prisma/schema.prisma     33 entités · 23 migrations
│   └── test/                    24 suites, 451 tests d'intégration
├── web/                         React 18 · Vite 5 · TanStack Query · Router
│   ├── src/pages/               45 écrans, répartis sur les quatre espaces
│   └── public/ds/bundle.js      le système de design compilé
├── docs/
│   ├── REPRISE.md               l'état exact, à lire en premier
│   ├── BACKLOG.md               ce qui attend une décision, et de qui
│   ├── INVENTAIRE-MAQUETTE.md   chaque écran, son état, ce qui lui manque
│   ├── rapport-pfa/             le rapport de stage et ses sources
│   └── soutenance/              la présentation, son discours et ses visuels
├── scripts/tester.mjs
└── .github/workflows/ci.yml
```

---

## Conventions

**Tout est nommé en français** — variables, fonctions, fichiers, messages
d'erreur, commentaires, messages de commit. Les seules exceptions sont les mots
imposés par un cadre extérieur : `useState`, `data`, `meta`, `links`, les noms
de colonnes Prisma déjà posés.

**Les commentaires expliquent pourquoi, jamais quoi.** Le code dit déjà ce
qu'il fait ; un commentaire utile dit ce qui casserait si on faisait autrement.

**La maquette fait foi.** Avant d'écrire un écran, on l'y lit — on ne
l'approxime pas de mémoire.

**Aucun secret, jamais.** `.env` est ignoré et ne doit jamais entrer dans le
dépôt.

**Contrat d'API** — livrable 11 §1. Préfixe `/api/v1`, enveloppe unique
`{ data, meta, links }`, et une seule forme d'erreur :

```json
{ "code": "facture_non_payee", "message": "…", "details": {} }
```

`code` est le contrat machine, stable et jamais traduit une fois publié ;
`message` est en français et s'affiche tel quel. Les identifiants et les
montants circulent **en chaînes de caractères** : un identifiant long arrondi
par le navigateur désignerait un autre établissement, et un centime perdu
fausserait une facture.

**Divergences.** Tout écart constaté avec un livrable est signalé et arbitré,
jamais tranché seul : il est consigné dans
[`docs/BACKLOG.md`](docs/BACKLOG.md) en attendant.

---

## Intégration continue

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) — à chaque poussée sur
`main` et à chaque pull request : installation, génération du client Prisma,
lint, construction, puis les 451 tests contre des services `mysql:8` et
`redis:7` montés neufs, schéma appliqué et données semées.

`main` est protégée : deux contrôles doivent passer avant toute fusion. **Une
pull request verte vaut donc preuve d'exécution** — c'est la raison d'en ouvrir
une plutôt que de pousser une branche seule.

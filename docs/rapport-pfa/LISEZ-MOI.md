# Rapport de PFA — sources LaTeX

Rapport de projet de fin d'année sur écoles360, prêt à compiler.

---

## Compiler

**Sur Overleaf**, le plus simple :

1. Compresser **tout le dossier `rapport-pfa`** en `.zip`.
2. Sur overleaf.com : *New Project → Upload Project*, déposer le `.zip`.
3. Vérifier que le document principal est `rapport.tex` (menu *Menu → Main
   document*), puis **Recompile**.

Overleaf compile deux fois tout seul, ce qui remplit la table des matières et
les renvois de figures.

**En local**, avec MiKTeX ou TeX Live :

```bash
pdflatex rapport.tex
pdflatex rapport.tex
```

Deux passes sont nécessaires : la première collecte les titres et les numéros
de figures, la seconde les place dans les tables.

---

## Ce qu'il reste à renseigner

Six champs, tous regroupés en haut de `rapport.tex`, entre crochets :

| Commande | À remplacer par |
|---|---|
| `\EncadrantEcole` | le nom de votre encadrant à l'ENSAF |
| `\MembreJury` | le nom du membre du jury |
| `\DateDebut` · `\DateFin` | les dates réelles du stage |
| `\AnneeUniversitaire` | à vérifier |
| `\NomEtudiant` | déjà renseigné, à vérifier |

Les deux logos de la page de garde sont facultatifs. Pour les afficher, déposer
`logo-ensaf.png` et `logo-usmba.png` dans `figures/` : sans ces fichiers, la
ligne reste simplement vide et la compilation se poursuit.

---

## Organisation des fichiers

```
rapport.tex              préambule, identité, styles, ordre des chapitres
chapitres/
  00-couverture.tex      page de garde
  01-liminaires.tex      remerciements, résumé, abstract, tables, abréviations
  02-introduction.tex    introduction générale
  03-organisme.tex       chapitre 1 — organisme d'accueil
  04-besoins.tex         chapitre 2 — problématique et besoins
  05-conception.tex      chapitre 3 — conception et choix techniques
  06-realisation.tex     chapitre 4 — réalisation
  07-validation.tex      chapitre 5 — validation, résultats et bilan
  08-conclusion.tex      conclusion générale et bibliographie
figures/                 14 captures d'écran, en niveaux de gris
capturer.mjs             script de reprise des captures
```

**Tout est en noir et blanc.** Aucune couleur n'est définie : les diagrammes
sont tracés en nuances de gris, et les captures ont été prises en niveaux de
gris par le navigateur lui-même, au moment du rendu.

**Les diagrammes sont tracés en TikZ**, directement dans les sources — il n'y a
donc aucune image à régénérer si vous voulez corriger un libellé. Neuf figures
sont concernées : cas d'utilisation, architecture, schéma relationnel, classes,
deux diagrammes de séquence, activité, deux diagrammes d'états et déploiement.

---

## Refaire les captures

Les quatorze captures viennent du site en fonctionnement. Pour les reprendre
après une évolution de l'interface :

```bash
docker compose -f docker-compose.dev.yml up -d
corepack pnpm --filter @ecoles360/web dev
node docs/rapport-pfa/capturer.mjs
```

Le script pilote Edge en arrière-plan, se connecte avec les comptes de
démonstration, et écrit les images dans `figures/`. Il **refuse de capturer un
écran si la session n'a pas pu s'ouvrir** : sans ce contrôle, un compte absent
de la base ferait photographier l'écran de connexion à la place du back-office.

Les captures supposent les comptes de démonstration présents et le mot de passe
de développement inchangé.

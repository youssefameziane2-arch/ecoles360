# Rapport de stage — sources LaTeX

Rapport de stage d'application sur écoles360, prêt à compiler.

---

## Compiler

**Sur Overleaf**, le plus simple :

1. Compresser **tout le dossier `rapport-pfa`** en `.zip`.
2. Sur overleaf.com : *New Project → Upload Project*, déposer le `.zip`.
3. Vérifier que le document principal est `rapport.tex` (*Menu → Main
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

## La page de garde

Elle reproduit le modèle Word fourni par l'école (`csa.docx`) : bandeau
d'en-tête, nature du stage, niveau, filière, société d'accueil, logo, sujet,
période, puis le bloc des signatures, dans cet ordre et avec ces intitulés.

Le **bandeau d'en-tête** du modèle porte trois écritures — arabe, tifinagh et
français. pdfLaTeX ne les compose pas sans une chaîne de polices
supplémentaire : il est donc repris en **image**, produite depuis
`bandeau-ensaf.html` avec les polices de Windows qui couvrent les trois
écritures (Ebrima pour le tifinagh, High Tower Text pour le français, comme le
modèle). Pour le regénérer après une correction :

```bash
node docs/rapport-pfa/capturer-livrables.mjs
```

Les **deux logos** posés au centre de la page sont celui du produit et celui de
la société d'accueil, J2HB.

Tous les champs sont des commandes regroupées en haut de `rapport.tex` :

| Commande | Valeur posée |
|---|---|
| `\NomEtudiant` | M. Youssef AMEZIANE |
| `\NatureStage` | Stage d'Application |
| `\NiveauEtude` | Elève Ingénieur en 2ᵉ année |
| `\Filiere` | Génie des Systèmes Communicants et Sécurité Informatique |
| `\Entreprise` | J2HB — Fès |
| `\SujetStage` | Conception et développement d'un annuaire digital… |
| `\PeriodeStage` | du 15/06 au 15/09 |
| `\EncadrantEcole` | M. Mohammed MOUTAIB |
| `\EncadrantEntreprise` | M. Jalal EL AMRANI |
| `\MembreJury` | M. Zakariae ELOUAZZANI |

**Un point à confirmer.** La mention « Stage d'Application » et « Elève
Ingénieur en 2ᵉ année » vient telle quelle du modèle ; si le rapport porte sur
une autre année, ce sont deux commandes à changer. Le modèle ne comporte pas de
ligne « Année universitaire » : elle n'est donc pas reproduite, et reste
commentée en bas de `chapitres/00-couverture.tex`.

---

## Organisation des fichiers

```
rapport.tex              préambule, identité, palette, styles, ordre des chapitres
chapitres/
  00-couverture.tex      page de garde, reprise du modèle de l'école
  01-liminaires.tex      remerciements, résumé, abstract, tables, abréviations
  02-introduction.tex    introduction générale
  03-organisme.tex       chapitre 1 — organisme d'accueil
  04-besoins.tex         chapitre 2 — problématique et besoins
  05-conception.tex      chapitre 3 — conception (phase 1)
  06-realisation.tex     chapitre 4 — développement, interfaces et CRM (phase 2)
  07-validation.tex      chapitre 5 — tests, déploiement, exploitation (phases 3 et 4)
  08-conclusion.tex      conclusion générale et bibliographie
figures/                 captures du site, extraits des livrables, logos, bandeau
bandeau-ensaf.html       source du bandeau d'en-tête
capturer.mjs             captures des écrans du site
capturer-livrables.mjs   captures du bandeau et des livrables de conception
```

---

## Conventions appliquées

- **Ordre des parties** : remerciements, résumé, abstract, table des matières,
  liste des figures, liste des tableaux, liste des abréviations, introduction
  générale, chapitres, conclusion générale, bibliographie.
- **Remerciements, résumé et abstract tiennent chacun sur une seule page.**
  Leur titre passe par `\liminaire`, plus léger que `\chapter*`, et leur
  interligne est resserré.
- **Les trois tables sont composées serré** pour que la table des matières
  tienne en trois pages.
- **Chaque chapitre s'ouvre sur sa propre page**, portant « Chapitre X : Titre »
  sur une seule ligne, le contenu commençant à la page suivante. La conclusion
  générale et la bibliographie s'annoncent de la même façon.
- **Ouverture et clôture de chapitre en gras**, sans titre et hors numérotation
  des sections.
- **Numéro de page en bas, centré**, sur toutes les pages.
- **Tableaux entièrement encadrés**, légende au-dessus.
- **Figures et légendes centrées**, légende au-dessous, au format
  « Figure 3.1 : Libellé ».
- **Une seule police** sur tout le document.
- **Aucune ligne isolée** en haut ni en bas d'une page : les pénalités de veuve
  et d'orpheline sont au maximum, ce qui évite qu'un mot occupe une page.
- **Bibliographie en vingt-quatre références**, toutes citées dans le texte par
  un numéro entre crochets, au format auteur-date.

---

## Les figures

**Neuf diagrammes sont tracés en TikZ**, directement dans les sources : phases
du projet, cas d'utilisation, modèle conceptuel de données, schéma relationnel,
classes, séquence, activité, états, déploiement, palette et logos. Corriger un
libellé ne demande donc aucune régénération d'image.

**Quatorze captures viennent du site en fonctionnement**, en couleurs. Pour les
reprendre après une évolution de l'interface :

```bash
docker compose -f docker-compose.dev.yml up -d
corepack pnpm --filter @ecoles360/web dev
node docs/rapport-pfa/capturer.mjs
```

Le script pilote Edge en arrière-plan, se connecte avec les comptes de
démonstration et écrit les images dans `figures/`. Il **refuse de capturer un
écran si la session n'a pas pu s'ouvrir** : sans ce contrôle, un compte absent
de la base ferait photographier l'écran de connexion à la place du back-office.

`--seulement=nom1,nom2` ne reprend que les écrans nommés, et `--gris` rend les
captures en niveaux de gris pour une impression en noir et blanc.

**Huit extraits viennent des livrables de conception** — benchmark, maquettes
fonctionnelles, fondation visuelle, système de design — repris par
`capturer-livrables.mjs`. Ce script attend les quatre pages HTML dans
`C:/Users/Pc/Downloads` ; en changer l'emplacement se fait en haut du fichier.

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

## Ce qu'il reste à vérifier

Tous les champs de la page de garde sont regroupés en haut de `rapport.tex` :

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

**Deux points à confirmer.** La mention « Stage d'Application » et « Elève
Ingénieur en 2ᵉ année » vient telle quelle du modèle Word fourni ; si le
rapport porte sur une autre année, ce sont deux commandes à changer. Le modèle
ne comporte **pas** de ligne « Année universitaire » : elle n'a donc pas été
reproduite, et reste commentée en bas de `chapitres/00-couverture.tex`.

### Le bandeau d'en-tête

Le modèle Word porte un bandeau en trois écritures — arabe, tifinagh et
français. pdfLaTeX ne sait pas composer les deux premières sans une chaîne de
polices supplémentaire. Deux possibilités :

- **telle quelle** : le bandeau est reconstruit avec le logo de l'université et
  les deux intitulés français. C'est ce qui se compile aujourd'hui ;
- **à l'identique** : exporter le bandeau du modèle Word en image (capture ou
  *Enregistrer comme image*) et la déposer dans `figures/entete-ensaf.png`.
  Elle sera alors utilisée automatiquement, à la place de la reconstruction.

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
  06-realisation.tex     chapitre 4 — développement et interfaces (phase 2)
  07-validation.tex      chapitre 5 — tests, déploiement, exploitation (phases 3 et 4)
  08-conclusion.tex      conclusion générale et bibliographie
figures/                 14 captures d'écran en couleurs, 3 logos
capturer.mjs             script de reprise des captures
```

---

## Conventions appliquées

- **Ordre des parties** : remerciements, résumé, abstract, table des matières,
  liste des figures, liste des tableaux, liste des abréviations, introduction
  générale, chapitres, conclusion générale, bibliographie.
- **Chaque chapitre s'ouvre sur sa propre page**, portant « Chapitre X : Titre »
  sur une seule ligne, le contenu commençant à la page suivante.
- **Ouverture et clôture de chapitre en gras**, sans titre et hors numérotation
  des sections.
- **Numéro de page en bas, centré**, sur toutes les pages.
- **Tableaux entièrement encadrés**, légende au-dessus.
- **Figures et légendes centrées**, légende au-dessous, au format
  « Figure 3.1 : Libellé ».
- **Une seule police** sur tout le document.
- **Bibliographie en seize références**, toutes citées dans le texte par un
  numéro entre crochets, au format auteur-date.

---

## Les figures

**Neuf diagrammes sont tracés en TikZ**, directement dans les sources : phases
du projet, cas d'utilisation, modèle conceptuel de données, schéma relationnel,
classes, deux diagrammes de séquence, activité, deux diagrammes d'états,
déploiement, maquette fonctionnelle, palette et logos. Corriger un libellé ne
demande donc aucune régénération d'image.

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

`node docs/rapport-pfa/capturer.mjs --gris` reprend les mêmes captures en
niveaux de gris, pour une impression en noir et blanc.

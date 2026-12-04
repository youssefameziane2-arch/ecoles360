# Présentation de soutenance

**36 diapositives, 17 min 31 s de discours.** Calibré pour une soutenance de
20 minutes, démonstration comprise.

---

## Ce qu'il faut garder ensemble

Les diapositives contiennent des **liens cliquables** vers les livrables de
conception. Ces liens sont relatifs : ils ne fonctionnent que si le fichier
`.pptx` reste **à côté** du dossier `livrables/`.

```
Soutenance-ecoles360.pptx                   ← celui de la soutenance
Soutenance-ecoles360-sans-animations.pptx   ← le filet
Discours-soutenance.pdf                     ← le discours, une demi-page par diapositive
Questions-du-jury.pdf                       ← 45 questions anticipées, et quoi répondre
discours.tex · questions.tex                ← les sources, à compiler sur Overleaf
livrables/                                  ← les quatre études, ouvertes depuis les diapositives
```

Déplacer le `.pptx` seul casse les liens. Déplacez le dossier entier.

---

## Les liens posés sur les diapositives

| Diapositive | Bouton | Ouvre |
|---|---|---|
| 04 · J2HB | Ouvrir autoecoles.ma | Le site en production, en ligne |
| 14 · Quatre livrables | 4 boutons | Benchmark, maquettes, fondation visuelle, système de design |
| 20 · Identité | Ouvrir la fondation visuelle | La palette justifiée |
| 21 · Maquettes et design | 2 boutons | Les maquettes, le système de design |
| 29 · Démonstration | Ouvrir le site | Le site en direct |

En mode diaporama, un clic sur le bouton ouvre la cible. Hors diaporama, il
faut maintenir `Ctrl` en cliquant.

---

## La démonstration

Elle se fait **en direct sur le site**, depuis le bouton de la diapositive 29.
Cette même diapositive affiche les comptes de démonstration, un par rôle :
établissement, secrétariat, commercial et administration. Le parent, lui, n'a
pas de compte — et c'est précisément le propos.

**Le mot de passe n'est pas sur la diapositive**, il est dans les notes du
présentateur et dans le document du discours. Un mot de passe projeté se
retrouve dans les photos de la salle ; celui-ci n'ouvre qu'un jeu de données
de développement, mais l'habitude, elle, se prend.

Avant de commencer, démarrez les services puis le serveur de développement,
et vérifiez que `http://localhost:5173` répond. Ouvrez-le **avant** la
soutenance, dans un onglet déjà connecté si possible : une démonstration qui
commence par un écran de connexion qui rame coûte une minute sur vingt.

---

## Le discours

`Discours-soutenance.pdf` donne **une demi-page par diapositive**, avec le
temps de parole estimé pour chacune. Le même texte se trouve dans les **notes
du présentateur** du `.pptx` : en mode présentateur, vous l'avez sous les yeux
sans papier.

Les passages entre crochets dans les notes, en italique gris dans le PDF, sont
des **rappels pour vous**, pas des phrases à prononcer. Ils ne comptent pas
dans le minutage.

Le vocabulaire est volontairement simple et reprend celui du rapport. Si une
phrase ne vous ressemble pas, changez-la dans `diapositives.mjs` et
reconstruisez : les notes et le document restent ainsi toujours identiques.

Le minutage est calculé à 160 mots par minute, qui est un débit calme. Si vous
parlez plus vite, vous gagnerez du temps sur les questions, pas l'inverse.

---

## Les questions du jury

`Questions-du-jury.pdf` prépare **45 questions**, rangées en huit parties : le
sujet et le modèle économique, la conception, les choix techniques, la
sécurité et les données personnelles, les tests, l'état du projet, votre
apprentissage, et les questions qui déstabilisent.

Les réponses sont écrites **comme on les dirait**, en deux à cinq phrases.
Une réponse apprise par cœur s'entend ; une réponse de trois minutes coûte
deux autres questions.

**Les limites y sont écrites aussi**, et c'est volontaire. La performance n'a
pas été mesurée, la couverture des tests n'a pas été calculée, aucune
restauration de sauvegarde n'a été éprouvée, et aucun tiers n'a audité la
sécurité. Ces quatre réponses sont préparées telles quelles. Un jury ne
sanctionne pas ce qui n'a pas été fait : il sanctionne ce qu'on prétend avoir
fait.

Les passages en italique gris sont des **rappels pour vous** : ce qu'il ne
faut pas improviser, ou ce qu'il faut adapter à la répartition réelle du
travail dans l'équipe. Trois réponses sont dans ce cas — celles qui touchent à
la mise en production.

---

## Ce qui a été retiré, et qui se dit à l'oral

La présentation **ne mentionne ni conteneurisation, ni images, ni registre**.
La chaîne de livraison montrée s'arrête à : code versionné, intégration
continue qui joue les 451 tests sur une base neuve, puis mise en service d'une
version éprouvée sur un serveur privé virtuel.

Si le jury pose la question de la mise en production, c'est le moment de dire
à l'oral ce que vos collègues ont pris en charge.

---

## Régénérer

```bash
node docs/soutenance/diapositives.mjs
```

```bash
node docs/soutenance/diapositives.mjs --sans-animations
```

```bash
node docs/soutenance/verifier.mjs
```

```bash
node docs/soutenance/questions.mjs
```

Si un visuel a changé :

```bash
node docs/soutenance/capturer-visuels.mjs --seulement=mcd,etats
```

Si une interface a changé (serveur de développement démarré) :

```bash
node docs/rapport-pfa/capturer.mjs --sortie=docs/soutenance/figures --cadre=1200x840 --seulement=public-accueil,public-resultats,public-fiche,espace-tableau-de-bord,admin-tableau-de-bord,admin-crm
```

---

## Organisation des fichiers

```
diapositives.mjs        le contenu et le discours : une diapositive s'y lit comme un paragraphe
construire.mjs          le moteur du .pptx : formes, texte, images, liens, animations, archive
pdf.mjs                 le moteur des documents PDF, sans dépendance
discours-pdf.mjs        le document du discours, en PDF et en LaTeX
questions.mjs           les 45 questions du jury, en PDF et en LaTeX
verifier.mjs            contrôle du fichier produit, faute de PowerPoint sur ce poste
capturer-visuels.mjs    reprend les visuels depuis les pages HTML
visuels/                les sources des 17 visuels, en HTML et en SVG
figures/                les visuels et les captures d'interface, en PNG
livrables/              les quatre études, ouvertes depuis les diapositives
squelette/              les parties fixes d'un .pptx (thème, masque, disposition)
```

---

## Deux garde-fous dans le moteur

**Les images ne peuvent plus se déformer.** Le moteur lit les dimensions
réelles de chaque PNG dans son en-tête, et avertit à la construction si une
image est posée à un rapport qui n'est pas le sien. Auparavant, ce rapport
était saisi à la main dans le contenu, et la moindre reprise d'une capture
l'écrasait sans que personne ne corrige le nombre.

**Les identifiants de relation sont résolus à l'écriture.** Une image ajoutée
après un lien aurait sinon décalé la numérotation, et les liens auraient
pointé sur les images.

---

## Ce que le contrôle vérifie, et ce qu'il ne vérifie pas

`verifier.mjs` relit l'archive, décompresse chaque entrée, fait analyser les
160 parties XML par l'analyseur du navigateur, et vérifie que chaque relation
interne pointe sur une partie existante.

**Il ne vérifie pas le rendu.** Aucune suite bureautique n'est installée ici :
les débordements de texte et les chevauchements n'ont pas pu être regardés
dans PowerPoint. C'est le premier passage à faire à l'ouverture.

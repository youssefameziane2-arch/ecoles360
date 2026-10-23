# Présentation de soutenance

**37 diapositives, 17 min 49 s de discours.** Calibré pour une soutenance de
20 minutes, démonstration comprise.

---

## Ce qu'il faut garder ensemble

Les diapositives contiennent des **liens cliquables** vers les livrables et la
démonstration. Ces liens sont relatifs : ils ne fonctionnent que si le fichier
`.pptx` reste **à côté** des dossiers `livrables/` et `demonstration/`.

```
Soutenance-ecoles360.pptx               ← celui de la soutenance
Soutenance-ecoles360-sans-animations.pptx   ← le filet
Discours-soutenance.pdf                 ← le discours, une demi-page par diapositive
discours.tex                            ← sa source, à compiler sur Overleaf
livrables/                              ← les quatre études, ouvertes depuis les diapositives
demonstration/                          ← la démonstration, et la place de la vidéo
```

Déplacer le `.pptx` seul casse les liens. Déplacez le dossier entier.

---

## Les liens posés sur les diapositives

| Diapositive | Bouton | Ouvre |
|---|---|---|
| 04 · J2HB | Ouvrir autoecoles.ma | Le site en production, en ligne |
| 14 · Quatre livrables | 4 boutons | Benchmark, maquettes, fondation visuelle, système de design |
| 15 · Benchmark | Ouvrir le benchmark complet | L'étude concurrentielle |
| 21 · Identité | Ouvrir la fondation visuelle | La palette justifiée |
| 22 · Maquettes et design | 2 boutons | Les maquettes, le système de design |
| 30 · Démonstration | 3 boutons | La vidéo, la démonstration guidée, le site en direct |

En mode diaporama, un clic sur le bouton ouvre la cible. Hors diaporama, il
faut maintenir `Ctrl` en cliquant.

---

## La vidéo de démonstration

`demonstration/demonstration.mp4` **est à enregistrer par vous** : aucun
encodeur vidéo n'est installé sur le poste qui a produit cette présentation.
Le script de tournage, plan par plan, est dans `demonstration/LISEZ-MOI.md` —
l'enregistreur intégré à Windows suffit (`Windows + Alt + R`).

En attendant, le deuxième bouton de la diapositive ouvre
`demonstration/demonstration.html` : une démonstration guidée de 14 plans qui
défile seule, se met en pause à la barre d'espace, et ne demande ni serveur ni
base de données. C'est le filet à garder même une fois la vidéo faite.

---

## Le discours

`Discours-soutenance.pdf` donne **une demi-page par diapositive**, avec le
temps de parole estimé pour chacune. Le même texte se trouve dans les **notes
du présentateur** du `.pptx` : en mode présentateur, vous l'avez sous les yeux
sans papier.

Le vocabulaire est volontairement simple et reprend celui du rapport. Si une
phrase ne vous ressemble pas, changez-la dans `diapositives.mjs` et
reconstruisez : les notes et le document restent ainsi toujours identiques.

Le minutage est calculé à 160 mots par minute, qui est un débit calme. Si vous
parlez plus vite, vous gagnerez du temps sur les questions, pas l'inverse.

---

## Régénérer

```bash
node docs/soutenance/diapositives.mjs
node docs/soutenance/diapositives.mjs --sans-animations
node docs/soutenance/verifier.mjs
```

Si un visuel a changé :

```bash
node docs/soutenance/capturer-visuels.mjs
node docs/soutenance/capturer-visuels.mjs --seulement=mcd,etats
```

Si une interface a changé (serveur de développement démarré) :

```bash
node docs/rapport-pfa/capturer.mjs --sortie=docs/soutenance/figures --cadre=1200x840 \
  --seulement=public-accueil,public-resultats,public-fiche,espace-tableau-de-bord,admin-tableau-de-bord,admin-crm
```

---

## Organisation des fichiers

```
diapositives.mjs        le contenu et le discours : une diapositive s'y lit comme un paragraphe
construire.mjs          le moteur : formes, texte, images, liens, animations, archive .pptx
discours-pdf.mjs        le document du discours, en PDF et en LaTeX
verifier.mjs            contrôle du fichier produit, faute de PowerPoint sur ce poste
capturer-visuels.mjs    reprend les visuels depuis les pages HTML
visuels/                les sources des 17 visuels, en HTML et en SVG
figures/                les visuels et les captures d'interface, en PNG
squelette/              les parties fixes d'un .pptx (thème, masque, disposition)
```

---

## Deux garde-fous dans le moteur

**Les images ne peuvent plus se déformer.** Le moteur lit les dimensions
réelles de chaque PNG dans son en-tête, et avertit à la construction si une
image est posée à un rapport qui n'est pas le sien. Auparavant, le rapport
était saisi à la main dans le contenu, et la moindre reprise d'une capture
l'écrasait sans que personne ne corrige le nombre.

**Les identifiants de relation sont résolus à l'écriture.** Une image ajoutée
après un lien aurait sinon décalé la numérotation, et les liens auraient
pointé sur les images.

---

## Ce que le contrôle vérifie, et ce qu'il ne vérifie pas

`verifier.mjs` relit l'archive, décompresse chaque entrée, fait analyser les
164 parties XML par l'analyseur du navigateur, et vérifie que chaque relation
interne pointe sur une partie existante.

**Il ne vérifie pas le rendu.** Aucune suite bureautique n'est installée ici :
les débordements de texte et les chevauchements n'ont pas pu être regardés
dans PowerPoint. C'est le premier passage à faire à l'ouverture.

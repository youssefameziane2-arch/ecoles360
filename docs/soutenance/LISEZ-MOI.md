# Présentation de soutenance

73 diapositives, générées depuis ce dossier. Le fichier à ouvrir est
`Soutenance-ecoles360.pptx`.

---

## Les deux fichiers

| Fichier | Quand s'en servir |
|---|---|
| `Soutenance-ecoles360.pptx` | **Celui de la soutenance.** Transition en fondu entre les diapositives, et apparition en cascade des blocs de chaque diapositive. |
| `Soutenance-ecoles360-sans-animations.pptx` | **Le filet.** Exactement le même contenu, sans aucune chronologie d'apparition. À utiliser si la salle tourne sur une version de PowerPoint qui refuse d'ouvrir le premier. |

Les animations se déclenchent toutes seules à l'arrivée sur la diapositive :
il n'y a **rien à cliquer** pour faire apparaître un bloc. Une diapositive
complète s'affiche en moins de deux secondes, donc aucune ne reste vide si
l'on parle vite.

---

## Régénérer

```bash
node docs/soutenance/diapositives.mjs
node docs/soutenance/diapositives.mjs --sans-animations
node docs/soutenance/verifier.mjs
```

Si un visuel a changé, le reprendre d'abord :

```bash
node docs/soutenance/capturer-visuels.mjs
node docs/soutenance/capturer-visuels.mjs --seulement=mcd,etats
```

---

## Organisation des fichiers

```
diapositives.mjs        le contenu : chaque diapositive s'y lit comme un paragraphe
construire.mjs          le moteur : formes, texte, images, animations, archive .pptx
verifier.mjs            contrôle du fichier produit, faute de PowerPoint sur ce poste
capturer-visuels.mjs    reprend les visuels depuis les pages HTML
visuels/
  infographies.html     frise, marché, acteurs, pipeline, facturation, livraison…
  diagrammes.html       cas d'utilisation, MCD, relationnel, classes, séquence, activité, états
figures/                les 17 visuels en PNG
squelette/              les parties fixes d'un .pptx (thème, masque, disposition)
```

Les captures d'écran du site et les extraits des livrables de conception ne
sont pas dupliqués ici : ils sont repris de `docs/rapport-pfa/figures/`.

---

## Pourquoi un générateur plutôt qu'un fichier PowerPoint

Trois raisons, dans l'ordre d'importance :

1. **Une correction de fond ne demande pas de refaire une mise en page.**
   Changer un chiffre, une formulation ou l'ordre de deux parties se fait sur
   une ligne, et toutes les diapositives restent alignées.
2. **Les diagrammes se corrigent en HTML**, pas à la souris. Déplacer une
   entité du modèle conceptuel ne demande pas de redessiner ses liens.
3. **Aucune dépendance.** Un `.pptx` est une archive de fichiers XML : le
   moteur l'écrit directement. Les parties immuables — thème, masque,
   disposition — viennent de `squelette/`, extrait d'un fichier qui s'ouvre
   correctement dans PowerPoint, plutôt que réécrites de mémoire.

---

## Ce que le contrôle vérifie, et ce qu'il ne vérifie pas

`verifier.mjs` relit l'archive produite, décompresse chaque entrée, fait
analyser les 162 parties XML par un vrai analyseur — celui du navigateur, pas
un comptage de balises —, puis vérifie que chaque relation pointe sur une
partie existante et que chaque partie est déclarée.

**Il ne vérifie pas le rendu.** Aucune suite bureautique n'est installée sur ce
poste : les débordements de texte, les chevauchements et le placement des
images n'ont pas pu être regardés dans PowerPoint. C'est le premier passage à
faire à l'ouverture.

---

## Plan des 73 diapositives

| | Partie | Diapositives |
|---|---|---|
| | Ouverture | Page de titre, plan, le projet en un coup d'œil |
| 01 | Contexte et organisme | J2HB, ses produits, la transposition du modèle, le marché, les manques, la mission, le calendrier |
| 02 | Analyse des besoins | Problématique, objectifs, acteurs, cas d'utilisation, besoins fonctionnels et non fonctionnels, règles de gestion |
| 03 | Conception | Livrables, benchmark, récits utilisateurs, Merise, UML, maquettes, identité, fondation visuelle, système de design, architecture, technologies, sécurité |
| 04 | Développement | Organisation, site public, espace établissement, back-office, secrétariat, CRM, facturation, journal d'audit, contrat d'API |
| 05 | Tests et bilan | Stratégie de tests, plan de tests, déploiement, exploitation, données personnelles, avancement, décisions attendues, difficultés, bilan, perspectives |

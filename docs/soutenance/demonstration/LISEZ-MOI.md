# La démonstration

La diapositive « Démonstration » porte deux boutons. Le premier ouvre une
vidéo, le second une démonstration guidée qui tourne dans le navigateur.

---

## Ce qui est livré, et ce qui ne l'est pas

| | État |
|---|---|
| `demonstration.html` | **Prêt.** Démonstration guidée de 14 plans, environ 2 min 30. Elle défile seule, se met en pause à la barre d'espace, et revient en arrière aux flèches. |
| `demonstration.mp4` | **À enregistrer par vous.** Le poste qui a produit cette présentation n'a aucun encodeur vidéo : je ne pouvais pas fabriquer ce fichier, et vous livrer une vidéo que je n'ai pas pu relire aurait été le plus mauvais moment pour découvrir qu'elle ne se lit pas. |

Déposez votre enregistrement **ici, sous le nom exact `demonstration.mp4`** :
le lien de la diapositive le trouvera sans rien changer.

---

## Enregistrer la vidéo — sans rien installer

Windows sait le faire seul.

1. Lancez le site : `docker compose -f docker-compose.dev.yml up -d` puis
   `corepack pnpm --filter @ecoles360/web dev`.
2. Ouvrez `http://127.0.0.1:5174` **en plein écran** (F11).
3. `Windows + Alt + R` démarre l'enregistrement, la même combinaison l'arrête.
   Le fichier arrive dans `Vidéos\Captures`.
4. Renommez-le `demonstration.mp4` et déposez-le dans ce dossier.

Si la barre de jeu ne s'ouvre pas : `Windows + G`, puis autoriser la capture.

---

## Le script de tournage

Comptez **2 min 30**. Ne commentez pas pendant l'enregistrement : vous
parlerez par-dessus le jour de la soutenance, et une vidéo muette se
réenregistre sans tout refaire.

| Plan | Durée | Ce que vous faites à l'écran |
|---|---|---|
| 01 | 10 s | Page d'accueil. Choisir « Primaire », puis « Casablanca ». Cliquer sur Rechercher. |
| 02 | 15 s | Résultats. Ouvrir un filtre, en cocher un, laisser la liste se recharger. Survoler la carte. |
| 03 | 20 s | Ouvrir une fiche. Faire défiler lentement : cycles, filières, galerie, avis. |
| 04 | 15 s | Cliquer sur « Contacter ». Remplir le formulaire, cocher le consentement, envoyer. |
| 05 | 10 s | Revenir à l'accueil, ouvrir « Inscrire mon établissement », montrer les formules. |
| 06 | 10 s | Se connecter avec `contact@almassira.ma`. Tableau de bord de l'établissement. |
| 07 | 15 s | Ouvrir « Ma fiche », modifier un champ, soumettre. Montrer le bandeau « en attente de validation ». |
| 08 | 10 s | Se connecter avec `direction@ecoles360.com`. Tableau de bord de l'administration. |
| 09 | 15 s | Écran Établissements : ouvrir la proposition en attente, l'accepter, montrer la fiche publiée. |
| 10 | 10 s | Écran Secrétariat : activer puis désactiver une permission. |
| 11 | 15 s | CRM Clients : filtrer par étape, faire avancer un prospect, programmer une relance. |
| 12 | 10 s | Commerciaux : montrer le chiffre d'affaires et les commissions. |
| 13 | 10 s | Journal d'audit : filtrer sur les dernières actions, montrer qu'aucun bouton ne modifie. |
| 14 | 5 s  | Retour à l'accueil. Fin. |

**Comptes de démonstration** : le mot de passe est le même pour tous, c'est
celui du jeu de données de développement. Ne le prononcez pas pendant la
soutenance et ne le laissez pas visible à l'écran.

---

## Si la vidéo ne part pas le jour J

Le second bouton de la diapositive ouvre `demonstration.html`. Elle ne demande
ni serveur, ni connexion, ni base de données : elle fonctionne même si la
machine de la salle n'a rien d'installé. C'est le filet à garder.

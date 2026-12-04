# Recette manuelle — parcourir le site à la main

*Vérifié le 11 octobre 2026, sur la base de développement semée.*

Ce document sert à **regarder les écrans**, ce que ni les 411 tests ni
l'intégration continue ne savent faire. Il va rôle par rôle, et dit à chaque
fois ce qu'il faut regarder — pas seulement où cliquer.

**La dernière section compte autant que les autres :** elle liste ce qui est
absent *par décision*. Sans elle, on signale comme défauts des choix qui
attendent le client.

---

## Avant de commencer

Les trois services doivent répondre :

```bash
docker compose -f docker-compose.dev.yml ps
```

Le front se sert sur **http://localhost:5173**, le port déclaré dans
`web/vite.config.ts`. L'API répond sur le port 3000.

```bash
corepack pnpm --filter @ecoles360/web dev
```

**Si l'adresse annoncée au démarrage n'est pas 5173, c'est que le port était
pris** et que Vite s'est replié sur le suivant. Le relever plutôt que le
supposer : un second serveur oublié a déjà fait écrire 5174 dans les scripts
de capture et dans la présentation de soutenance, où le lien tombait ensuite
dans le vide sur une machine propre.

---

## Les comptes

Tous ont le même mot de passe : **`motdepasse-de-demonstration`**

| Rôle | Adresse | Particularité |
|---|---|---|
| Administration | `direction@ecoles360.com` | voit tout |
| Établissement | `contact@almassira.ma` | Lycée Al Massira |
| Secrétariat | `sara.s@ecoles360.com` | les **trois** portées |
| Secrétariat | `yassine.b@ecoles360.com` | portée **avis révoquée** |
| Secrétariat | `khalid.a@ecoles360.com` | compte **suspendu** |
| Commercial | `younes.c@ecoles360.com` | |
| Commercial | `karim.o@ecoles360.com` | |
| Commercial | `jalal.e@ecoles360.com` | |

Les trois derniers secrétariats ne sont pas des doublons : **ce sont les cas
limites de RG05 et RG25**, et c'est avec eux qu'on éprouve les portées.

Pour poser votre propre mot de passe avant une démonstration, voir
`docs/DEMARRER.md`.

---

## 1 · Le site public — sans être connecté

> http://127.0.0.1:5174

| Écran | Ce qu'il faut regarder |
|---|---|
| Accueil `/` | le carrousel tourne toutes les 5 s · les villes affichent des comptes réels · la bannière d'aide porte le nom et le téléphone d'un vrai conseiller |
| Recherche `/etablissements` | **12 fiches validées**, pas une de plus |
| — filtres | ville, type, budget, note, tri |
| — **champ Budget** | tapez `15000` : l'URL ne doit changer **qu'une fois**, après une pause. Si elle change à chaque chiffre, c'est une régression du 9 octobre |
| — carte | le bouton « Carte » d'un résultat doit l'y situer |
| Fiche `/etablissements/lycee-al-massira-casablanca` | galerie, onglets, avis, bandeau multi-cycles, réseaux sociaux, horaires, carte |
| — **liens sociaux** | ils doivent ouvrir Facebook et Instagram. Un lien absent est normal si l'adresse enregistrée est invalide — c'est le filtre de sécurité du 9 octobre |
| — déposer un avis | formulaire en bas ; l'avis part **en attente**, il n'apparaît pas tout de suite (RG06) |
| Ville `/villes/casablanca` | compte, note moyenne, répartition par type |
| À propos `/a-propos` | histoire, valeurs, engagements, équipe, coordonnées |
| FAQ `/faq` | accordéon |
| Blog `/blog` | **7 articles approuvés** · ouvrez-en un |
| Inscription `/inscription-etablissement` | formulaire en 2 étapes, formules de visibilité, consentement obligatoire (RG09) |

### Le test qui compte le plus ici

Ouvrez une fiche **non validée** :

> http://127.0.0.1:5174/etablissements/creche-les-petits-genies-casablanca

Elle doit répondre **« Établissement introuvable »** — jamais « accès
interdit ». Un 403 confirmerait qu'un dossier existe (RG03).

---

## 2 · Mot de passe oublié

Depuis `/connexion`, cliquez **« Mot de passe oublié ? »**.

Le formulaire doit s'ouvrir **dans la même carte**, puis afficher « Lien
envoyé » avec l'adresse saisie.

**Le message est identique que le compte existe ou non** — tapez
`nimporte@quoi.ma` pour le vérifier. C'est volontaire : une réponse différente
ferait de ce formulaire un annuaire de comptes.

⚠️ **Aucun e-mail ne partira** : il n'y a pas encore de compte SMTP. Le circuit
est complet et éprouvé, il attend cinq lignes dans `.env`.

---

## 3 · Espace établissement

> `contact@almassira.ma`

| Écran | Ce qu'il faut regarder |
|---|---|
| `/espace` | indicateurs, vues du mois, demandes |
| `/espace/fiche` | **modifiez la description et enregistrez** |
| | → la fiche publique **ne doit pas bouger** : la modification part en file de validation (RG20). C'est le cœur du produit |
| `/espace/avis` | les avis reçus, et la possibilité d'y répondre (RG07) |
| `/espace/demandes` | **vide, et c'est normal** — le formulaire de contact a été retiré des fiches à votre demande |
| `/espace/statistiques` | vues, clics « Appeler », contacts WhatsApp, origine des contacts |
| `/espace/blog` | rédiger un article → il part **en attente**, pas en ligne |
| `/espace/facturation` | abonnement en cours et factures |
| **La cloche**, en haut | ouvrez-la : elle marque tout comme lu, et chaque ligne mène à l'écran qui permet d'agir |

---

## 4 · Secrétariat — le test des portées

C'est ici qu'on éprouve RG05. **Connectez-vous successivement aux trois.**

**`sara.s@ecoles360.com`** — les trois portées. Elle voit *Ma fiche*, *Avis*,
*Demandes*.

**`yassine.b@ecoles360.com`** — portée **avis révoquée**. Son menu ne doit
**pas** porter *Avis*. Et si vous tapez `/espace/avis` à la main dans l'URL,
le serveur doit refuser : la navigation n'est pas la sécurité, c'est le
serveur qui décide.

**`khalid.a@ecoles360.com`** — compte **suspendu**. La connexion doit être
refusée (RG25).

---

## 5 · Espace commercial

> `younes.c@ecoles360.com`

| Écran | Ce qu'il faut regarder |
|---|---|
| `/commercial` | tableau de bord de son portefeuille |
| `/commercial/agenda` | **calendrier du mois** : lundi en tête, pastille sur les jours chargés, clic qui filtre la liste · relances dues, retards signalés, « c'est fait » (RG17) |
| `/commercial/leads` | son pipeline — **et seulement le sien** |
| `/commercial/transferts` | commissions par facture et par statut (RG18) |
| `/commercial/statistiques` | **page d'attente** — ce qu'un commercial doit y lire n'est pas défini |
| `/commercial/blog` | ses articles, soumis à validation |

**Le test de cloisonnement :** connectez-vous avec `karim.o@ecoles360.com` et
vérifiez qu'il ne voit **pas** les leads de Younes.

---

## 6 · Administration

> `direction@ecoles360.com`

### Les files à traiter

| Écran | Données en place |
|---|---|
| `/admin` | activité, à traiter, visites, top établissements, pipeline CRM, dernières factures |
| `/admin/propositions` | **1 proposition en attente** — approuvez-la, puis vérifiez que la fiche publique a changé (RG20) |
| `/admin/avis` | **1 avis en attente** — publiez-le, puis regardez la note de la fiche se recalculer (RG08) |
| `/admin/blog` | **1 article en attente** — relisez, approuvez ou refusez |

### La chaîne commerciale

| Écran | Ce qu'il faut regarder |
|---|---|
| `/admin/etablissements` | 12 validées, 2 en attente, 2 suspendues · boutons Profil, Photos, **Abonnement**, Valider, Masquer, Suspendre |
| — **Abonnement** | ouvrez le panneau sous une fiche : choisissez la formule, saisissez un tarif, ouvrez l'abonnement |
| — **le récapitulatif** | base HT, remise annuelle, total HT, TVA, **total TTC** doivent s'afficher **avant** d'émettre. C'est l'ajout du 9 octobre |
| — émettre puis encaisser | et vérifier qu'une fiche ne se valide pas sans encaissement (RG14) |
| — **paiement à la vue** | sur une fiche **publiée**, le panneau propose « Paiement à la vue » : posez un prix et un plafond de 3, ouvrez le contrat |
| — **le comptage** | ouvrez ensuite la **page profil publique** de cette école quatre ou cinq fois, puis rouvrez le panneau. Le compteur doit s'arrêter à 3 — « jamais dépassé » (RG12) — et la cloche porter une alerte |
| — **la facture des vues** | « Émettre une facture » n'apparaît qu'une fois des vues comptées, et le montant est celui du compteur, pas un nombre saisi |
| `/admin/crm` | pipeline en 6 colonnes, relances, attribution des dossiers |
| `/admin/facturation` | indicateurs, historique, encaissement |
| `/admin/sponsorings` | campagnes · vérifiez ensuite que les sponsorisés passent en tête de la recherche publique (RG19) |
| `/admin/commerciaux` | carte sombre du CA de l'équipe, **planchers de tarification**, et une carte par commercial |
| — **le taux par personne** | « Modifier » sur un commercial, posez 10 dans « Taux de commission » : son badge passe à « Commission 10 % » et les autres gardent « 8 % (global) » |
| — **les planchers** | posez 1 800 dans « Plancher abonnement mensuel », puis essayez d'ouvrir un abonnement à 1 000 : l'API doit refuser. **Remettez 0 ensuite** — aucun montant n'a été arrêté par le client |
| — **la corbeille** | sur un commercial qui a des commissions, elle doit **refuser en expliquant** qu'il se suspend. Sur un compte créé à l'instant, elle supprime |

### Administration de la plateforme

| Écran | Ce qu'il faut regarder |
|---|---|
| `/admin/secretariat` | **créez un compte** : le mot de passe tiré au sort s'affiche **une seule fois**. Accordez des portées avec les bascules, suspendez, réinitialisez |
| — **filtres et recherche** | les pastilles Tous / Actifs / Suspendus portent leur compte, et la recherche filtre sur le nom, l'adresse et le rattachement |
| — **MDP** | réinitialise le mot de passe et **coupe les sessions** du titulaire (RG25). Le nouveau s'affiche une seule fois |
| — **Modifier** | corrige nom, adresse et rattachement. Changer l'adresse **ferme les sessions en cours** : c'est l'identifiant de connexion |
| `/admin/statistiques` | filtres période / ville / type · **cinq indicateurs** · courbe · **Recherches par ville** · vues par type · classement |
| — **essai à faire** | filtrez sur un type : le taux de transformation peut dépasser 100 %, et la note sous la tuile doit l'expliquer |
| `/admin/contenu` | pages CMS, FAQ, catégories d'articles |
| `/admin/journal` | journal d'audit — **en lecture seule** (RG15) |
| `/admin/base` | explorateur de base : six tables, sans mots de passe ni coordonnées de parents |
| `/admin/parametres` | TVA, commission (**8 %**), remise annuelle, délai de rappel, et les **deux planchers** — semés à zéro tant que le client n'a pas arrêté leurs montants |

### Faire vivre les statistiques

Les tuiles « Recherches » ne bougeront que si vous cherchez. Faites **trois ou
quatre recherches** sur le site public avec des villes différentes, puis
revenez sur `/admin/statistiques` : les barres « Recherches par ville »
doivent apparaître.

---

## 7 · Ce qui est absent par décision — **pas des défauts**

| Ce que vous ne verrez pas | Pourquoi |
|---|---|
| Aucun e-mail n'arrive | pas de compte SMTP — le circuit est prêt, il attend 5 lignes dans `.env` |
| « Visites du site » affiche des **vues de fiches** | « visite » n'est pas défini : session, visiteur unique ou page vue ? |
| « Taux de contact » absent (espace établissement) | numérateur et dénominateur indéfinis |
| Statistiques du commercial : page d'attente | ce qu'il doit y lire n'est écrit nulle part |
| Transfert de dossier entre commerciaux | défini nulle part |
| `[À COMPLÉTER]` dans les mentions légales | raison sociale, RC/ICE, directeur de publication, hébergeur |
| Pas de **reçu** de facture | il doit porter ces mentions légales |
| Page À propos : pas d'image d'histoire, pas de carte, pas de réseaux sociaux | ces contenus n'ont pas été fournis |
| Inscription : pas de témoignages, pas de FAQ dédiée | idem |
| Pas de grille de tarifs publique | le tarif est négocié par contrat et n'est jamais public |
| « Demandes de contact » vide | le formulaire a été retiré des fiches à votre demande |

---

## 8 · Résidus dans la base de développement

Cinq établissements d'essai polluent les écrans : `testing`, `j2hb`, `j2hbb`,
`École Facturation 1791309525`, `École Démo Abonnement`. Ils apparaissent dans
le classement et les factures.

**Deux portent des factures payées** : les supprimer cascade sur des lignes
financières. À ne pas faire sans décision.

---

## Si vous cassez quelque chose

La base de développement se reconstruit :

```bash
docker compose -f docker-compose.dev.yml exec api node dist/cli.js db:seed
```

Le semis est **idempotent** et ne réécrit jamais un mot de passe existant.

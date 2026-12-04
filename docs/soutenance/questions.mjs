/**
 * Les questions que le jury peut poser, et ce qu'il faut répondre.
 *
 * CE DOCUMENT NE SE RÉCITE PAS. Les réponses sont écrites comme on les dirait,
 * en deux à cinq phrases : assez pour répondre, assez court pour qu'on puisse
 * enchaîner. Une réponse apprise par cœur s'entend, et une réponse de trois
 * minutes coûte deux autres questions.
 *
 * LES LIMITES SONT ÉCRITES AUSSI, et c'est volontaire. Un jury ne sanctionne
 * pas ce qui n'a pas été fait, il sanctionne ce qu'on prétend avoir fait.
 * « Je ne l'ai pas mesuré » est une réponse, « c'est très performant » n'en
 * est pas une.
 *
 * Usage : node docs/soutenance/questions.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  Flux, construirePdf, couper,
  PAGE_L, PAGE_H, MARGE, COLONNE,
  NAVY, ROUGE, GRIS, FILET, ENCRE,
} from './pdf.mjs';

// ---------------------------------------------------------------------------
//  Le contenu
// ---------------------------------------------------------------------------

const SECTIONS = [
  {
    titre: 'Sur le sujet et le modèle économique',
    questions: [
      {
        q: 'Des annuaires d’écoles, il en existe déjà. Qu’apportez-vous de plus ?',
        r: 'Les annuaires généralistes donnent des coordonnées, pas de quoi comparer : ni frais, ni cycles, ni langues décrits de la même façon. Le concurrent le plus abouti du secteur fait mieux, mais il ne couvre que trente-sept écoles à Casablanca, quand un annuaire généraliste en affiche quatre cent quatre-vingt-trois, et son parcours s’arrête au lycée. Notre créneau, c’est le parcours complet, de la crèche au supérieur, avec des avis vérifiés et une fiche normalisée. C’est la ligne que personne ne remplit dans la grille comparative.',
      },
      {
        q: 'Comment le site gagne-t-il de l’argent si tout est gratuit ?',
        r: 'Il est gratuit pour les familles, et c’est une condition de son fonctionnement : dès qu’on demande une inscription pour voir une information, on perd les parents. Les recettes viennent des établissements, sous quatre formes : un abonnement, un paiement à la vue, une mise en avant sponsorisée, et les commissions des commerciaux sur ces ventes. C’est exactement le modèle que l’entreprise fait déjà fonctionner sur son annuaire d’auto-écoles.',
      },
      {
        q: 'Comment allez-vous remplir le catalogue au lancement ? Un annuaire vide ne sert à rien.',
        r: 'C’est le point le plus sensible du lancement, et il est identifié comme tel. La réponse prévue est d’amorcer le catalogue à partir des listes officielles d’établissements autorisés, puis d’inviter les écoles à enrichir leur fiche. Le fichier de départ fait partie des points qui attendent une décision du client : c’est lui qui dispose des données.',
        note: 'Ne pas promettre un volume. Le fichier d’amorçage n’est pas encore fourni.',
      },
      {
        q: 'Pourquoi cette entreprise vous a-t-elle confié un projet complet ?',
        r: 'Parce qu’elle avait déjà le modèle, pas le produit. J2HB exploite un annuaire d’auto-écoles depuis plusieurs années : elle savait ce qu’elle voulait obtenir, et cherchait quelqu’un pour le transposer sur un secteur plus riche. Mon encadrant en entreprise a tenu le rôle de porteur fonctionnel tout au long du stage, et c’est lui qui a tranché les règles métier.',
      },
      {
        q: 'Le nom « écoles360 » : pourquoi ce choix ?',
        r: 'Il associe l’objet du service aux écoles, et le « 360 » à l’idée d’une vue complète : un établissement présenté sous tous ses aspects, et un parcours suivi de la crèche au supérieur. C’est aussi ce qui nous distingue du concurrent, qui s’arrête au lycée. Le nom et le logo existaient avant mon arrivée ; j’ai construit l’identité visuelle autour.',
      },
    ],
  },

  {
    titre: 'Sur la conception',
    questions: [
      {
        q: 'Pourquoi avoir utilisé Merise et UML ? L’un des deux ne suffisait-il pas ?',
        r: 'Ils ne répondent pas à la même question. Merise m’a servi à stabiliser les données : quelles entités existent, et comment elles se relient. UML m’a servi à décrire les comportements : qui déclenche quoi, dans quel ordre, et par quels états passe une fiche ou un avis. J’ai fait Merise d’abord, parce qu’une erreur sur le modèle de données coûte beaucoup plus cher à corriger qu’une erreur sur un enchaînement d’écrans.',
      },
      {
        q: 'Trente-trois entités, n’est-ce pas beaucoup pour un annuaire ?',
        r: 'C’est ce que le périmètre impose. Un annuaire d’auto-écoles aurait besoin de beaucoup moins. Ici, une même fiche peut couvrir sept types d’établissement et plusieurs cycles, avec des filières, des langues, des activités, des photos, des horaires. Et le produit ne s’arrête pas à la fiche : il porte aussi la prospection, la facturation, les permissions et le journal d’audit. Chaque bloc métier apporte ses entités.',
      },
      {
        q: 'D’où viennent vos vingt-sept règles de gestion ? Les avez-vous inventées ?',
        r: 'Non, et c’est un point sur lequel j’ai été strict. Elles viennent des livrables du projet et des arbitrages du client. Quand une règle manquait ou que deux documents se contredisaient — ce qui est arrivé sur treize points — je l’ai écrit et soumis, plutôt que de trancher seul. Une règle inventée compile, passe les tests, et ne se découvre qu’à la recette : c’est le moment le plus coûteux pour s’en apercevoir.',
      },
      {
        q: 'Pourquoi séparer l’interface web de l’interface de programmation ?',
        r: 'Pour qu’il n’y ait qu’un seul endroit où une décision est prise. L’interface affiche et saisit, elle ne décide de rien : si elle masque un bouton, cela ne protège rien, puisqu’on peut appeler le serveur directement. En plaçant les vingt-sept règles, les sessions et les autorisations dans l’interface de programmation, j’ai un seul endroit à vérifier et un seul endroit à tester.',
      },
      {
        q: 'Qu’est-ce qu’un système de design, et pourquoi en faire un pour un projet de trois mois ?',
        r: 'C’est un ensemble de décisions nommées et documentées : les couleurs, les tailles de texte, les arrondis, les espacements, et une bibliothèque de composants réutilisables. Sans cela, les interfaces développées écran par écran dérivent : les teintes et les espacements se multiplient jusqu’à ce que plus rien ne se ressemble. Avec quarante-cinq écrans à produire en trois mois, c’est l’investissement qui se rentabilise le plus vite.',
      },
      {
        q: 'Vous avez fait des maquettes en noir et blanc. N’est-ce pas du temps perdu ?',
        r: 'C’est l’inverse. Tant qu’il n’y a pas de couleur, on discute la structure et la hiérarchie de l’information, pas l’apparence. Plusieurs décisions sont nées à ce stade, dont la séparation entre la file des demandes de contact et le suivi commercial, qui occupaient d’abord le même écran. Et parce que les écrans ont été arbitrés avant le développement, aucune reprise n’a été nécessaire ensuite pour une raison d’apparence.',
      },
    ],
  },

  {
    titre: 'Sur les choix techniques',
    questions: [
      {
        q: 'Pourquoi ces technologies plutôt que d’autres ?',
        r: 'Chaque choix répond à une contrainte du sujet. Un typage statique des deux côtés, parce qu’une interface qui affiche un champ inexistant doit échouer à la compilation, pas en production. Un cadriciel à modules et intercepteurs côté serveur, pour que les contrôles de session, de rôle et de permission s’appliquent de façon transversale au lieu d’être réécrits route par route. Une base relationnelle, parce que les transactions, les contraintes d’unicité et les verrous sont exactement ce sur quoi reposent les règles du produit.',
      },
      {
        q: 'Que se passe-t-il si deux personnes font la même action en même temps ?',
        r: 'Trois endroits du produit ne supportent pas la concurrence, et ils sont protégés par des verrous de ligne, à l’intérieur d’une transaction. Le comptage des vues, pour que le plafond mensuel ne soit jamais dépassé. La numérotation des factures, qui doit former une séquence continue, sans trou ni doublon. Et l’unicité de la proposition de fiche en attente. Dans les trois cas, une lecture suivie d’une écriture aurait laissé passer deux requêtes simultanées. Ces trois invariants sont éprouvés par des tests avec des clients distincts.',
      },
      {
        q: 'Comment stockez-vous les mots de passe ?',
        r: 'Ils ne sont jamais conservés. On stocke une empreinte produite par une fonction de dérivation lente, avec un sel propre à chaque compte. À la connexion, l’empreinte est recalculée et comparée en temps constant, pour qu’aucune information ne filtre par la durée de la réponse. Même avec un accès complet à la base, on ne peut pas remonter aux mots de passe.',
      },
      {
        q: 'Pourquoi faire circuler les identifiants et les montants en chaînes de caractères ?',
        r: 'Parce que les nombres du langage côté navigateur perdent en précision au-delà d’un certain rang. Un identifiant long arrondi désignerait un autre établissement, et un montant arrondi fausserait une facture. En les transmettant comme du texte, on garantit que ce qui part de la base est exactement ce qui arrive à l’écran.',
      },
      {
        q: 'Comment gérez-vous les photos des établissements ?',
        r: 'Les images ne sont jamais mises en base : seul leur chemin y est conservé. Le fichier est écrit sur le disque, sous un nom tiré au sort — jamais celui fourni par le client, qui pourrait servir à écraser un fichier existant. Et le type de l’image est vérifié sur la signature réelle de ses premiers octets, pas sur le type déclaré dans la requête, qui n’engage que celui qui l’envoie.',
      },
      {
        q: 'Et si la base de données tombe ?',
        r: 'Une sauvegarde quotidienne de la base et des médias est prévue, conservée en dehors du serveur, et la procédure de remise en service est documentée pas à pas. Je dois être honnête sur un point : je n’ai pas pu éprouver une restauration réelle, faute d’un serveur définitif pendant le stage. Et une sauvegarde qu’on n’a jamais restaurée n’est pas encore une sauvegarde — c’est pour cela que je l’annonce « à éprouver » et non « faite ».',
      },
      {
        q: 'Combien d’utilisateurs le site supporte-t-il ?',
        r: 'Je ne l’ai pas mesuré, donc je ne donnerai pas de chiffre. Ce qui est en place côté conception : les listes sont paginées, les images servies à la taille utile, les requêtes les plus fréquentes appuyées sur des index, et une limitation de débit protège les routes sensibles. La campagne de mesure sous charge fait partie des perspectives à court terme.',
        note: 'Ne jamais improviser un nombre d’utilisateurs. « Je ne l’ai pas mesuré » est la bonne réponse.',
      },
    ],
  },

  {
    titre: 'Sur la sécurité et les données personnelles',
    questions: [
      {
        q: 'Comment protégez-vous les données des familles ?',
        r: 'Quatre contrôles s’enchaînent avant qu’une route protégée ne s’exécute : la validité de la session, le rôle du compte, la permission exigée, et la conformité de la requête. Ils sont appliqués de façon transversale, pas route par route, ce qui évite l’oubli ponctuel qui ouvrirait un accès sans que rien ne le signale. Côté données, aucune demande de contact n’est acceptée sans consentement explicite, et les traces d’audience ne contiennent ni identifiant de visiteur ni adresse réseau.',
      },
      {
        q: 'Qu’avez-vous fait concrètement pour la loi 09-08 ?',
        r: 'Quatre choses. J’ai recensé ce qui est collecté et pourquoi. J’ai rendu le consentement explicite et bloquant : la case n’est pas pré-cochée et son refus empêche le dépôt. J’ai défini une durée de conservation par catégorie, et le journal d’audit est purgé au-delà de trois ans. Enfin, j’ai réuni les éléments techniques du dossier de déclaration. Le dépôt lui-même relève de l’entreprise, qui est le responsable de traitement — ce n’est pas au stagiaire de le signer.',
      },
      {
        q: 'Comment empêchez-vous un établissement de se déclarer lui-même « vérifié » ?',
        r: 'Par la validation des entrées, et non par une règle écrite pour chaque attribut. Tout champ non déclaré dans la description d’une requête la fait échouer. Comme les attributs de plateforme — sponsorisé, vérifié, premium, note moyenne — ne figurent dans aucune description de charge utile cliente, toute tentative de les transmettre est rejetée automatiquement. C’est la règle vingt-sept, et elle est satisfaite par construction.',
      },
      {
        q: 'Et si quelqu’un publie un faux avis, ou un avis diffamatoire ?',
        r: 'Un avis naît en attente de modération : il n’est jamais public avant d’avoir été lu. La note moyenne n’est recalculée qu’au moment de la décision, donc un avis en attente n’influence rien. L’établissement dispose en plus d’un droit de réponse public, et peut signaler un avis, ce qui le remet dans la file de modération.',
      },
      {
        q: 'Avez-vous traité les attaques classiques : injection, script injecté, falsification de requête ?',
        r: 'L’injection est écartée par l’accès typé à la base, qui construit des requêtes paramétrées et ne concatène jamais de texte. Le script injecté est écarté par la bibliothèque d’interface, qui échappe par défaut tout ce qu’elle affiche. La falsification de requête inter-sites est écartée par un jeton distinct, exigé à chaque écriture, et par un cookie de session inaccessible au script de la page.',
      },
      {
        q: 'Avez-vous fait auditer la sécurité par quelqu’un d’autre ?',
        r: 'Non, et c’est une limite que j’assume. J’ai appliqué les recommandations publiques sur l’authentification et la gestion de session, et j’ai écrit des tests qui échouent si un contrôle disparaît. Mais une revue par un tiers reste à faire : on ne peut pas auditer son propre travail. Elle figure dans les perspectives à moyen terme.',
      },
      {
        q: 'Pourquoi répondre « introuvable » plutôt que « interdit » sur une fiche non validée ?',
        r: 'Parce que répondre « interdit » confirme que la ressource existe. Sur un annuaire, cela permettrait de découvrir qu’un établissement est en cours de référencement avant qu’il ne l’ait annoncé. La règle est donc : on ne confirme jamais l’existence de ce qu’on n’a pas le droit de voir. Elle vaut pour les brouillons, les fiches non validées et les avis en attente.',
      },
    ],
  },

  {
    titre: 'Sur les tests et la qualité',
    questions: [
      {
        q: 'Quatre cent cinquante et un tests : quel est votre taux de couverture ?',
        r: 'Je ne l’ai pas mesuré en pourcentage de lignes, et je préfère le dire. Ce que je peux affirmer, c’est que les règles les plus structurantes ont chacune leur scénario, et que ces scénarios vérifient un comportement observable : une fiche non validée répond introuvable, une proposition double est refusée, un compte suspendu perd sa session. Un taux de couverture élevé sur des tests qui n’affirment rien ne prouverait pas grand-chose.',
        note: 'Ne pas annoncer de pourcentage : il n’a pas été calculé.',
      },
      {
        q: 'Pourquoi des tests d’intégration plutôt que des tests unitaires ?',
        r: 'Parce que ce que je dois garantir, ce sont des règles métier, et une règle se vérifie sur le comportement complet, pas sur une fonction isolée de son contexte. Je démarre donc l’application entière et je l’interroge par de vraies requêtes. Cela coûte plus cher à l’exécution, mais un test unitaire qui passe pendant que la règle est contournée ailleurs ne sert à rien.',
      },
      {
        q: 'Vous testez contre une vraie base de données ? Ce n’est pas lourd ?',
        r: 'Si, c’est plus lent. Mais les transactions, les contraintes d’unicité et les verrous de ligne n’existent que sur le vrai moteur. Les éprouver sur une base allégée n’aurait rien prouvé, et c’est précisément sur ces trois mécanismes que reposent les invariants du produit. Le même choix vaut pour le serveur de sessions.',
      },
      {
        q: 'Avez-vous testé l’interface ?',
        r: 'Pas automatiquement. L’interface est vérifiée par une recette manuelle, jouée avec un compte de chaque rôle, sur ce que les tests ne savent pas juger : la lisibilité, l’enchaînement des écrans, le rendu sur téléphone. Les tests automatisés portent sur le serveur, c’est-à-dire là où sont les règles.',
      },
      {
        q: 'Qu’est-ce qui vous garantit qu’une modification ne casse rien ?',
        r: 'Chaque proposition de modification déclenche une chaîne d’intégration continue, qui monte une base de données et un serveur de sessions neufs, applique le schéma, charge un jeu de données, puis joue les quatre cent cinquante et un tests. Si un seul échoue, la modification n’entre pas. Et le seuil est fixé à zéro avertissement toléré sur l’analyse statique.',
      },
    ],
  },

  {
    titre: 'Sur l’état du projet',
    questions: [
      {
        q: 'Le site est-il en ligne ?',
        r: 'Pas encore ouvert au public. L’application fonctionne de bout en bout sur l’environnement de démonstration, celui que je viens de vous montrer. La mise en production proprement dite a été prise en charge par d’autres personnes de l’équipe ; de mon côté, j’ai préparé ce qui en dépend : la procédure d’installation, les contrôles de santé et les éléments de la déclaration des données personnelles.',
        note: 'Adapter cette phrase à la répartition réelle du travail dans l’équipe.',
      },
      {
        q: 'Trente-sept écrans sur quarante-cinq : pourquoi pas quarante-cinq ?',
        r: 'Parce que huit écrans dépendent de décisions qui ne m’appartiennent pas. Neuf points attendent un arbitrage du client ou une information que lui seul détient : la place du paiement à la vue au regard de la règle de publication, les montants des planchers de tarification, la définition de deux indicateurs, un compte d’envoi de courriel, les mentions légales de l’entreprise, le fichier d’alimentation du catalogue. Je les ai consignés avec leurs options plutôt que de décider à sa place.',
      },
      {
        q: 'N’est-ce pas une façon élégante de dire que ce n’est pas fini ?',
        r: 'La chaîne principale fonctionne de bout en bout : un établissement peut être démarché, qualifié, référencé, facturé puis publié ; une famille peut le trouver, le contacter et l’évaluer ; l’exploitant peut piloter, modérer et tracer. Ce qui manque n’est pas du travail inabouti, ce sont des décisions. Et sur un produit qui sera exploité, décider à la place du client est précisément l’erreur à ne pas commettre.',
      },
      {
        q: 'Combien de temps faudrait-il pour terminer ?',
        r: 'Une fois les décisions prises, les huit écrans restants représentent de l’ordre de deux semaines. Le reste du temps n’est pas du développement : c’est la mesure de performance, la revue de sécurité par un tiers et la restauration éprouvée d’une sauvegarde. Je donne cet ordre de grandeur sous réserve, puisqu’il dépend des arbitrages qui restent à rendre.',
      },
      {
        q: 'Quelle a été votre part exacte dans ce travail ?',
        r: 'La conception, le développement de l’interface et du serveur, la base de données et la campagne de tests. L’identité du produit — le nom, le logo — existait avant moi, et j’ai construit la charte visuelle et le système de design autour. Les règles métier viennent du client, qui les a arbitrées au fil du stage. Et la mise en production a été prise en charge par d’autres personnes de l’équipe.',
        note: 'Adapter à la répartition réelle. Une réponse qui s’attribue le travail d’autrui se retourne toujours contre celui qui la donne.',
      },
    ],
  },

  {
    titre: 'Sur votre apprentissage',
    questions: [
      {
        q: 'Qu’est-ce qui a été le plus difficile ?',
        r: 'La correction du modèle en cours de route. J’avais conçu le secrétariat comme l’employé d’une école, rattaché à sa fiche ; le client a corrigé : c’est le personnel du site, et une permission vaut pour tout le catalogue. La conséquence a traversé toutes les couches — le modèle de données, les routes, les écrans, les libellés. Ce que j’en retiens, c’est qu’une erreur de modèle coûte d’autant plus cher qu’elle est découverte tard.',
      },
      {
        q: 'Qu’auriez-vous fait différemment ?',
        r: 'Deux choses. J’aurais fait valider le modèle des rôles et des permissions par le client dès la première semaine, en le lui montrant sur un écran plutôt que sur un document — c’est ce qui aurait évité la correction du secrétariat. Et j’aurais rendu les erreurs techniques visibles plus tôt : j’ai perdu du temps à douter de mon code alors que le problème venait de l’environnement de développement.',
      },
      {
        q: 'Qu’est-ce que ce stage vous a appris que l’école ne vous avait pas appris ?',
        r: 'La différence entre faire fonctionner un programme et en répondre. Un prototype se juge à ce qu’il montre ; un produit destiné à l’exploitation se juge à ce qu’il refuse, à ce qu’il trace et à ce qu’il laisse vérifier. Les notions d’authentification, de session, de contrôle d’accès et de protection des données, que j’avais vues en cours, ont trouvé ici un terrain où chacune devait produire un comportement observable et testable.',
      },
      {
        q: 'Si vous deviez retenir une seule chose de ce projet ?',
        r: 'Qu’une règle non testée n’est pas une règle. Tant qu’aucun test n’échoue lorsqu’on la contredit, ce n’est qu’une intention, et elle finira par être contournée sans que personne ne s’en aperçoive. Les quatre cent cinquante et un tests ne mesurent pas une qualité : ils rendent les règles opposables.',
      },
      {
        q: 'Avez-vous travaillé seul ?',
        r: 'Sur la conception et le développement, oui, avec un encadrement fonctionnel serré : mon encadrant en entreprise tranchait les règles, et deux informaticiens de la société relisaient les choix d’architecture. La mise en production, elle, a été prise en charge par d’autres personnes de l’équipe. Le travail en autonomie ne veut pas dire travailler sans personne à qui demander.',
        note: 'Adapter à la répartition réelle.',
      },
    ],
  },

  {
    titre: 'Les questions qui déstabilisent, et comment ne pas s’y perdre',
    questions: [
      {
        q: 'Au fond, ce n’est qu’un site qui crée, lit, modifie et supprime des fiches.',
        r: 'La partie publique, oui, et c’est volontaire : elle doit rester simple. Ce qui ne l’est pas, c’est ce qui l’alimente. Une fiche ne devient publique qu’après l’encaissement d’un abonnement ; l’établissement ne peut pas l’écrire, il propose ; une permission accordée s’applique à tout le catalogue et se retire à la seconde ; un compteur de vues ne doit jamais dépasser son plafond, même sous accès simultanés. Ce sont ces règles, et non les écrans, qui ont demandé le travail.',
      },
      {
        q: 'Vous nous montrez beaucoup de méthode. Où est la difficulté technique ?',
        r: 'Elle est dans les endroits où deux requêtes se croisent. La numérotation des factures, le plafond de vues et l’unicité de la proposition en attente ne tolèrent pas la concurrence : il a fallu des verrous de ligne dans des transactions, et des tests qui lancent des clients distincts pour le prouver. Elle est aussi dans le contrôle d’accès, qui doit s’appliquer sans être réécrit à chaque route, parce que c’est l’oubli ponctuel qui ouvre une brèche.',
      },
      {
        q: 'Pourquoi devrions-nous croire vos chiffres ?',
        r: 'Ceux du marché viennent du dossier d’analyse que j’ai remis au client : chaque donnée y est rattachée à sa source, avec sa date de consultation. Ceux du produit se recomptent dans le dépôt : les entités, les routes, les écrans et les tests. Et ceux que je n’ai pas mesurés — la performance, la couverture — je ne les donne pas.',
      },
      {
        q: 'Et si le client refuse les choix que vous avez faits ?',
        r: 'Les choix structurants ont été validés au fur et à mesure, par des démonstrations régulières plutôt que par un document en fin de parcours. C’est d’ailleurs comme cela que la correction du secrétariat est arrivée, à mi-stage. Sur les points que je ne pouvais pas trancher, je n’ai rien choisi : je les ai consignés avec leurs options et leurs conséquences, pour que la décision se prenne en connaissance de cause.',
      },
      {
        q: 'Une question dont vous ne connaissez pas la réponse.',
        r: 'Dites-le. « Je ne l’ai pas vérifié, je ne veux pas vous répondre de travers » vaut infiniment mieux qu’une réponse approximative — un jury d’ingénieurs repère la seconde immédiatement. Vous pouvez enchaîner sur ce que vous savez du sujet, ou sur la façon dont vous iriez le vérifier.',
        note: 'Celle-ci n’est pas une question du jury : c’est la règle à appliquer quand vous êtes pris de court.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------
//  Le PDF
// ---------------------------------------------------------------------------

const HAUT = PAGE_H - MARGE;
const BAS = MARGE + 14;

const nombreQuestions = SECTIONS.reduce((s, section) => s + section.questions.length, 0);

const pages = [];
let flux = null;
let y = 0;

function nouvellePage() {
  flux = new Flux();
  flux.couleur(...NAVY).texte(MARGE, HAUT + 6, 'Questions du jury', { police: 'F2', corps: 10 });
  flux.couleur(...GRIS).texte(
    MARGE, HAUT - 8,
    `ecoles360.com  ·  ${nombreQuestions} questions préparées  ·  les réponses se disent, elles ne se récitent pas`,
    { corps: 8.5 },
  );
  flux.trait(MARGE, HAUT - 16, COLONNE, 0.8, ...FILET);
  pages.push(flux);
  y = HAUT - 44;
}

/** Réserve la place d'un bloc, ou passe à la page suivante. */
function assurerPlace(hauteur) {
  if (y - hauteur < BAS) nouvellePage();
}

nouvellePage();

for (const section of SECTIONS) {
  assurerPlace(120);

  y -= 10;
  flux.trait(MARGE, y + 14, COLONNE, 2, ...NAVY);
  y -= 6;
  flux.couleur(...NAVY).texte(MARGE, y, section.titre.toUpperCase(), { police: 'F2', corps: 11.5 });
  y -= 24;

  for (const entree of section.questions) {
    const lignesQ = couper(entree.q, COLONNE - 22, 11, true);
    const lignesR = couper(entree.r, COLONNE - 22, 10, false);
    const lignesN = entree.note ? couper(entree.note, COLONNE - 34, 9, false) : [];

    assurerPlace(lignesQ.length * 14 + lignesR.length * 13.5 + lignesN.length * 12 + 26);

    flux.trait(MARGE, y + 10, 2.5, -(lignesQ.length * 14 - 2), ...ROUGE);
    for (const ligne of lignesQ) {
      flux.couleur(...NAVY).texte(MARGE + 14, y, ligne, { police: 'F2', corps: 11 });
      y -= 14;
    }

    y -= 4;
    flux.couleur(...ENCRE);
    for (const ligne of lignesR) {
      flux.texte(MARGE + 14, y, ligne, { corps: 10 });
      y -= 13.5;
    }

    if (lignesN.length) {
      y -= 3;
      flux.couleur(...GRIS);
      for (const ligne of lignesN) {
        flux.texte(MARGE + 26, y, `— ${ligne}`, { police: 'F3', corps: 9 });
        y -= 12;
      }
    }

    y -= 14;
  }
}

pages.forEach((page, i) => {
  page.couleur(...GRIS).texte(PAGE_L - MARGE - 40, MARGE - 22, `${i + 1} / ${pages.length}`, { corps: 8.5 });
});

const racine = import.meta.dirname;
const cheminPdf = path.join(racine, 'Questions-du-jury.pdf');
fs.writeFileSync(cheminPdf, construirePdf(pages, 'Questions du jury · ecoles360.com'));

// ---------------------------------------------------------------------------
//  La source LaTeX
// ---------------------------------------------------------------------------

const echapperTex = (texte) =>
  texte
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');

const corps = SECTIONS.map((section) => {
  const questions = section.questions.map((entree) =>
    `\\question{${echapperTex(entree.q)}}\n${echapperTex(entree.r)}\n` +
    (entree.note ? `\\rappel{${echapperTex(entree.note)}}\n` : ''),
  ).join('\n');

  return `\\partie{${echapperTex(section.titre)}}\n\n${questions}`;
}).join('\n');

const source = `%==============================================================================
%  Questions du jury — anticipation et réponses
%
%  Compilation : pdflatex questions.tex
%  Produit par docs/soutenance/questions.mjs : corriger là-bas, pas ici.
%==============================================================================

\\documentclass[11pt,a4paper]{article}

\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage[french]{babel}
\\usepackage[a4paper,margin=2.2cm,top=2.4cm,bottom=2cm]{geometry}
\\usepackage{xcolor}
\\usepackage{fancyhdr}
\\usepackage{enumitem}

\\definecolor{navy}{HTML}{1D3557}
\\definecolor{rouge}{HTML}{E63946}
\\definecolor{gris}{HTML}{5A6472}

\\pagestyle{fancy}
\\fancyhf{}
\\fancyhead[L]{\\color{navy}\\bfseries\\small Questions du jury}
\\fancyhead[R]{\\color{gris}\\small ecoles360.com \\;·\\; ${nombreQuestions} questions}
\\fancyfoot[C]{\\color{gris}\\small\\thepage}
\\renewcommand{\\headrulewidth}{0.4pt}

\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{6pt}

\\newcommand{\\partie}[1]{%
  \\vspace{10pt}{\\color{navy}\\rule{\\linewidth}{1.4pt}}\\par\\vspace{2pt}%
  {\\color{navy}\\bfseries\\large #1}\\par\\vspace{6pt}}

\\newcommand{\\question}[1]{%
  \\vspace{8pt}\\noindent{\\color{rouge}\\rule{2pt}{10pt}}\\;{\\color{navy}\\bfseries #1}\\par\\vspace{2pt}}

\\newcommand{\\rappel}[1]{%
  \\par\\vspace{3pt}\\hspace{14pt}{\\color{gris}\\itshape\\footnotesize— #1}\\par}

\\begin{document}

{\\color{gris}\\itshape Les réponses sont écrites comme on les dirait, en deux à cinq
phrases. Une réponse apprise par cœur s'entend ; une réponse de trois minutes
coûte deux autres questions. Les limites y sont écrites aussi : un jury ne
sanctionne pas ce qui n'a pas été fait, il sanctionne ce qu'on prétend avoir fait.}

${corps}

\\end{document}
`;

fs.writeFileSync(path.join(racine, 'questions.tex'), source, 'utf8');

console.log(
  `${nombreQuestions} questions · ${SECTIONS.length} parties · ${pages.length} pages\n${cheminPdf}`,
);

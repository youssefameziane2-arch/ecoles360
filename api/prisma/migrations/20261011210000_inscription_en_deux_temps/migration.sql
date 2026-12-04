-- Inscription en deux temps — la moitié qui s'arrête en route compte aussi.
--
-- CE QUI CHANGE, ET POURQUOI. Le formulaire public n'enregistrait rien tant
-- qu'il n'était pas complet : un directeur qui laissait son nom et son numéro
-- puis fermait l'onglet ne laissait aucune trace. C'est pourtant un prospect
-- qualifié — il a fait la moitié du chemin — et c'est précisément celui qu'un
-- commercial peut rattraper d'un appel.
--
-- `etablissement_nom` DEVIENT NULLABLE, et c'est le cœur de la migration. La
-- première étape ne demande qu'un nom de personne et un téléphone ; le nom de
-- l'établissement n'arrive qu'à la seconde. Y mettre un texte de remplissage
-- — « (non renseigné) » — aurait pollué le CRM d'une chaîne qu'il aurait
-- fallu reconnaître partout, et qui serait un jour partie dans un courriel.
--
-- `complete_le` DIT CE QUE `statut_pipeline` NE PEUT PAS DIRE. On aurait pu
-- ajouter une septième valeur au pipeline ; elle aurait créé une colonne de
-- plus dans le kanban de la maquette, qui en dessine six, et mêlé deux
-- questions distinctes : OÙ EN EST la négociation, et LA DEMANDE EST-ELLE
-- COMPLÈTE. Un prospect incomplet est « nouveau » comme les autres ; il lui
-- manque seulement des champs.
--
-- Les lignes existantes sont déclarées complètes : elles ont toutes été
-- enregistrées par l'ancien formulaire, qui exigeait tout.
--
-- `jeton_reprise` RELIE LES DEUX ÉTAPES SANS EXPOSER D'IDENTIFIANT. La
-- réponse de la première étape ne peut pas rendre l'identifiant du prospect :
-- la route publique s'en garde depuis toujours, parce que le publier donnerait
-- le compte des demandes reçues à quiconque en dépose deux. Un aléa de 32
-- octets le remplace, et ne permet que de compléter SA PROPRE demande.
--
-- Il n'est pas haché, contrairement aux jetons de mot de passe, et la
-- différence est assumée : celui-là donne accès à un compte, celui-ci permet
-- d'ajouter une ville et un type à une ligne de CRM. Le hacher n'achèterait
-- rien.

ALTER TABLE `prospects`
  MODIFY `etablissement_nom` VARCHAR(180) NULL,
  ADD COLUMN `complete_le`   TIMESTAMP(0) NULL     AFTER `consentement`,
  ADD COLUMN `jeton_reprise` VARCHAR(64)  NULL     AFTER `complete_le`;

UPDATE `prospects` SET `complete_le` = `cree_le`;

-- L'unicité sert la reprise : deux prospects ne peuvent pas répondre au même
-- jeton. Plusieurs valent NULL — MySQL l'autorise sur un index unique, et
-- c'est le cas de toutes les lignes déjà complètes.
CREATE UNIQUE INDEX `idx_pros_jeton` ON `prospects` (`jeton_reprise`);

-- L'écran du commercial cherche les incomplètes, les plus anciennes d'abord.
CREATE INDEX `idx_pros_incompletes` ON `prospects` (`complete_le`, `cree_le`);

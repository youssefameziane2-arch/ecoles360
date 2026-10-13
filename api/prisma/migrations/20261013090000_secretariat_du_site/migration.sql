-- Le secrétariat est le personnel du SITE, pas celui d'une école.
--
-- DÉCISION DU CLIENT DU 13 OCTOBRE 2026, et elle renverse ce que le livrable
-- décrivait : « une secrétaire à qui l'on confie les avis les modère TOUS, et
-- celle à qui l'on confie les fiches agit sur TOUTES les fiches ». Le
-- rattachement à un établissement n'a donc plus d'objet.
--
-- CE QUE LA COLONNE FAISAIT. Elle bornait un compte de secrétariat à une seule
-- fiche : `PorteeEspaceGuard` la lisait à chaque requête de `/mon-espace`, et
-- la portée déléguée ne disait que ce qu'on pouvait faire SUR CETTE FICHE-LÀ.
-- Le secrétariat travaillait donc dans l'espace de l'établissement, comme un
-- employé de l'école. C'est précisément le contresens que le client corrige.
--
-- CE QUI LA REMPLACE : rien. La portée devient la seule borne, et elle porte
-- désormais sur le site entier. Le secrétariat passe du côté back-office, où
-- `ScopesGuard` vérifie déjà les portées sans aucune notion d'établissement.
--
-- AUCUN AUTRE RÔLE NE S'EN SERVAIT. Un compte établissement est rattaché par
-- `etablissements.proprietaire_user_id`, dans l'autre sens, et ce lien-là ne
-- bouge pas. La contrainte était d'ailleurs en `ON DELETE SET NULL` : la
-- supprimer ne met donc en péril aucune intégrité référentielle.
--
-- IRRÉVERSIBLE. Le rattachement des comptes existants est perdu ; il ne sert
-- plus à rien dans le nouveau modèle, et le garder « au cas où » laisserait
-- une colonne que plus aucune ligne de code ne lit — celles-là se révèlent un
-- jour en production, quand quelqu'un les croit encore vivantes.

ALTER TABLE `users`
  DROP FOREIGN KEY `users_etablissement_rattache_id_fkey`;

ALTER TABLE `users`
  DROP COLUMN `etablissement_rattache_id`;

-- Taux de commission propre à chaque commercial — RG18.
--
-- UN SEUL TAUX POUR TOUS JUSQU'ICI, lu dans `parametres_facturation`
-- (`commission_pct`, fixé à 8 % par le client le 7 octobre). L'écran
-- « Commerciaux » de la maquette en montre pourtant deux différents — 8 % pour
-- l'un, 10 % pour l'autre —, et le client l'a confirmé : le taux se négocie
-- par personne.
--
-- NULLABLE, ET C'EST LE POINT. Un commercial sans taux propre suit le
-- paramètre global : c'est le comportement d'aujourd'hui, et il reste celui de
-- tous les comptes existants après cette migration. Mettre 8 % en dur dans
-- chaque ligne aurait figé la valeur du jour — changer le taux par défaut
-- n'aurait alors plus rien changé pour personne, ce qui est l'inverse de ce
-- qu'un paramètre global sert à faire.
--
-- `DECIMAL(5,2)` : jusqu'à 999,99 %. La borne est large exprès — c'est la
-- validation qui refuse l'absurde, pas la colonne, et une contrainte trop
-- serrée se découvre un jour en production sur un cas qu'on n'avait pas prévu.

ALTER TABLE `users`
  ADD COLUMN `commission_pct` DECIMAL(5,2) NULL AFTER `blog_actif`;

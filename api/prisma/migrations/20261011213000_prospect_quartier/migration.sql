-- « Quartier / adresse » du formulaire d'inscription — maquette `isInscription`.
--
-- LE CHAMP EXISTAIT DANS LA MAQUETTE ET NULLE PART AILLEURS. Le formulaire
-- public le demande — « Quartier, rue… » — mais le prospect n'avait où le
-- mettre : il se perdait à l'envoi. Un commercial qui rappelle un directeur de
-- Casablanca sans savoir s'il est à Maârif ou à Aïn Diab repart de zéro.
--
-- UNE MIGRATION À PART de celle qui ouvre l'inscription en deux temps, bien
-- qu'écrite dans la même heure : la première est déjà appliquée aux trois
-- bases, et Prisma garde une empreinte de chaque fichier. La retoucher ferait
-- échouer `migrate deploy` sur « migration modified after being applied » —
-- en production, au pire moment.
--
-- NULLABLE : il est facultatif dans la maquette, et l'inscription en deux
-- temps crée de toute façon le prospect avant que cet écran n'existe.

ALTER TABLE `prospects`
  ADD COLUMN `quartier` VARCHAR(120) NULL AFTER `ville`;

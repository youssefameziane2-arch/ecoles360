-- Un rappel AVANT la coupure, et pas seulement au moment où elle tombe.
--
-- `plafond_vue_atteint` prévenait l'école une fois le plafond franchi, donc
-- une fois sa fiche déjà masquée. Le client a demandé qu'elle soit prévenue
-- pendant qu'elle peut encore agir : la valeur ajoutée ici porte ce rappel.
--
-- ELLE EST INSÉRÉE AVANT `plafond_vue_atteint`, pas à la fin. MySQL ordonne
-- les valeurs d'un ENUM par leur position, et c'est cet ordre qui sert aux
-- comparaisons et aux tris. Les deux rappels du plafond se suivent donc, le
-- proche avant l'atteint, ce qui se lit dans n'importe quel export.
ALTER TABLE `notifications`
  MODIFY COLUMN `type` ENUM(
    'echeance_abonnement',
    'plafond_vue_proche',
    'plafond_vue_atteint',
    'demande',
    'moderation',
    'proposition_fiche',
    'inscription'
  ) NOT NULL;

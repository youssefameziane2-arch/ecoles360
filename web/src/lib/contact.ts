/**
 * Adresse de contact affichée sur le site — UNE SEULE source.
 *
 * Elle était recopiée en dur à quatre endroits (pied de page, FAQ, pages
 * légales, écran d'échec au démarrage), et pointait vers une boîte qui
 * n'existait pas : un message envoyé revenait en erreur sans que personne ne le
 * sache. Changer d'adresse — par exemple le jour où une boîte sur le domaine
 * sera ouverte — se fait ici, et nulle part ailleurs.
 */
export const COURRIEL_CONTACT = 'jhb.plus@yahoo.com';

/** Lien `mailto:` correspondant, pour les `href`. */
export const LIEN_COURRIEL_CONTACT = `mailto:${COURRIEL_CONTACT}`;

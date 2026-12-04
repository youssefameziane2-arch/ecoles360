/**
 * Contenus de la page « Inscrire mon établissement » et du pied de page.
 *
 * LES TEXTES SONT CEUX DE LA MAQUETTE, MOT POUR MOT — `insTestimonials`,
 * `insResults`, `insFaqItems` et `benefits` de `écoles360.dc.html`. Les
 * recopier ici plutôt que de les laisser dans le composant React change une
 * chose essentielle : le client peut les corriger depuis le back-office,
 * sans livraison.
 *
 * ILS VIEILLIRONT, et c'est tout l'enjeu. Un témoignage reste au nom d'un
 * directeur qui a changé d'établissement ; « 85 000 parents chaque mois »
 * cesse d'être vrai un jour, dans un sens ou dans l'autre. Un argument
 * commercial faux sur la page qui vend coûte plus cher que pas d'argument.
 *
 * SÉPARÉ DU SEMIS, comme `pages-legales.ts` : c'est de la prose commerciale,
 * pas du code, et la mêler au semis la rendrait illisible à qui doit la
 * relire.
 */

export const PAGE_INSCRIPTION = {
  titre: 'Inscrire mon établissement',
  blocs: {
    accroche: 'Référencez votre établissement sur écoles360',
    sous_titre:
      'Rejoignez l’annuaire de référence des écoles privées au Maroc et touchez des milliers ' +
      'de parents en recherche active.',

    avantages: [
      {
        titre: 'Plus de visibilité',
        texte: 'Apparaissez devant les parents qui recherchent une école près de chez vous.',
        icone: 'eye',
      },
      {
        titre: 'Contacts qualifiés',
        texte: 'Recevez appels et messages WhatsApp de familles réellement intéressées.',
        icone: 'users',
      },
      {
        titre: 'Statistiques en temps réel',
        texte: 'Suivez vues, appels et clics depuis votre tableau de bord dédié.',
        icone: 'bar-chart',
      },
      {
        titre: 'Fiche mise en avant',
        texte:
          'Une fiche complète et à jour — photos, tarifs indicatifs, avis — qui inspire ' +
          'confiance aux familles.',
        icone: 'check-circle',
      },
    ],

    etapes: [
      {
        titre: 'Créez votre fiche',
        texte: 'Remplissez les informations de votre établissement en quelques minutes.',
      },
      {
        titre: 'Validation sous 48 h',
        texte: 'Nos équipes vérifient et publient votre fiche rapidement.',
      },
      {
        titre: 'Gagnez en visibilité',
        texte: 'Recevez vos premiers contacts de parents qualifiés.',
      },
    ],

    /**
     * LES QUATRE CHIFFRES DE LA MAQUETTE, ET ILS SONT À VÉRIFIER.
     *
     * « 24 villes couvertes » est faux aujourd'hui : le référentiel en compte
     * douze, et six seulement portent une fiche validée. Les trois autres
     * n'ont aucune source dans le produit. Ils sont semés tels quels parce
     * que la maquette fait foi et que le client doit les relire — c'est
     * précisément pour cela qu'ils sont désormais modifiables depuis le
     * back-office, et non figés dans le code.
     */
    chiffres: [
      { valeur: '+38 %', libelle: 'de contacts en moyenne après 3 mois' },
      { valeur: '48 h', libelle: 'pour publier votre fiche' },
      { valeur: '85 000', libelle: 'parents actifs chaque mois' },
      { valeur: '24', libelle: 'villes couvertes' },
    ],

    temoignages: [
      {
        nom: 'Rachid A.',
        fonction: 'Directeur, Lycée Al Massira',
        texte:
          'Depuis notre inscription, nous recevons des demandes de parents vraiment ciblés. ' +
          'La fiche est simple à gérer et notre visibilité a nettement progressé.',
      },
      {
        nom: 'Nadia B.',
        fonction: 'Directrice, Institut Lumière',
        texte:
          'L’abonnement a doublé nos appels en période d’inscription. Le tableau de bord nous ' +
          'montre exactement d’où viennent les contacts.',
      },
      {
        nom: 'Karim I.',
        fonction: 'Gérant, Centre Digital Skills',
        texte:
          'Mise en ligne rapide et accompagnement au top. Un vrai canal d’acquisition pour ' +
          'notre centre de formation.',
      },
    ],

    faq: [
      {
        question: 'Combien de temps pour publier ma fiche ?',
        reponse:
          'Après envoi de votre demande, nos équipes valident les informations sous 48 h ' +
          'ouvrées avant la mise en ligne.',
      },
      {
        question: 'Puis-je modifier ma fiche plus tard ?',
        reponse:
          'Oui, votre espace professionnel vous permet de modifier photos, textes, filières et ' +
          'coordonnées à tout moment.',
      },
      {
        question: 'Comment fonctionne la facturation ?',
        reponse:
          'Trois formules : un mois d’essai gratuit avec toutes les options, un abonnement ' +
          'mensuel ou annuel (−10 % si paiement de l’année en une fois), ou un paiement à la ' +
          'vue de votre page profil. Les tarifs sont définis avec votre conseiller.',
      },
    ],
  },
};

/**
 * Pied de page.
 *
 * `reseaux` EST VIDE, ET C'EST L'ÉTAT JUSTE. Les comptes sociaux d'écoles360
 * n'ont pas été fournis ; la maquette en dessine six, mais six pastilles qui
 * ne mènent nulle part valent moins que pas de pastille du tout. L'écran
 * « Contenu du site » permet de les ajouter dès qu'ils existent, et la rangée
 * apparaît alors d'elle-même.
 */
export const PIED_DE_PAGE = {
  titre: 'Pied de page',
  blocs: {
    signature:
      'L’annuaire de référence des établissements scolaires privés au Maroc. Recherchez, ' +
      'comparez et contactez en toute confiance.',
    reseaux: [] as { plateforme: string; url: string; libelle?: string }[],
  },
};

import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

/**
 * En-tête du site public.
 *
 * Reprend la composition retenue au chantier UI des maquettes : logo, nav,
 * « Connexion » en outline et « Inscrivez-vous » en primaire. Le composant
 * Header du design system est mono-CTA et ne suffisait pas — c'est noté dans
 * le CLAUDE.md de conception.
 *
 * LA MISE EN PAGE VIT DANS `styles.css` (classes `e3-entete*`), PAS EN STYLE
 * EN LIGNE. Un style en ligne l'emporte sur toute media query : tant qu'il
 * portait la disposition, l'en-tête gardait sa ligne unique de bureau jusque
 * sur un téléphone — recherche écrasée, « Inscrivez-vous » coupé et défilement
 * horizontal de toute la page sous 800 px. Sous 900 px, les liens passent dans
 * un menu dépliant ; sous 640 px, la recherche prend sa propre ligne.
 */
export function EnTete() {
  const naviguer = useNavigate();
  const { pathname } = useLocation();
  const [recherche, setRecherche] = useState("");
  const [menuOuvert, setMenuOuvert] = useState(false);

  // Un menu resté ouvert après un clic recouvrirait la page qu'on vient
  // d'ouvrir : il se referme à chaque changement d'adresse.
  useEffect(() => {
    setMenuOuvert(false);
  }, [pathname]);

  const soumettre = (evenement: React.FormEvent) => {
    evenement.preventDefault();
    const q = recherche.trim();
    naviguer(
      q ? `/etablissements?q=${encodeURIComponent(q)}` : "/etablissements",
    );
  };

  return (
    <header className="e3-entete">
      <div className="conteneur e3-entete-barre">
        {/* LE LOGO LIVRÉ, pas un mot-symbole recomposé en CSS. La version à
            encre sombre (`ecoles360-logo.png`) est celle qui tient sur fond
            blanc.

            34 px ET NON 28 : la maquette pose 28, mais son logo n'a pas la
            baseline « ANNUAIRES MAROC » sous le mot, qui mange le tiers de la
            hauteur de l'image livrée. À 28 px, la marque était illisible. */}
        <Link
          to="/"
          className="e3-entete-logo"
          aria-label="écoles360 — accueil"
        >
          <img src="/ecoles360-logo.png" alt="écoles360" />
        </Link>

        <form
          onSubmit={soumettre}
          className="e3-entete-recherche"
          role="search"
        >
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un établissement, une ville…"
            aria-label="Rechercher un établissement"
          />
        </form>

        <button
          type="button"
          className="e3-entete-burger"
          aria-label={menuOuvert ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={menuOuvert}
          aria-controls="e3-entete-nav"
          onClick={() => setMenuOuvert((ouvert) => !ouvert)}
        >
          <span />
          <span />
          <span />
        </button>

        <nav
          id="e3-entete-nav"
          className={
            menuOuvert ? "e3-entete-nav e3-entete-nav--ouvert" : "e3-entete-nav"
          }
        >
          {/* Quatre entrées, dans l'ordre de la maquette : Accueil,
              Établissements, Blog, À propos. */}
          <Link to="/etablissements" className="e3-entete-lien">
            Établissements
          </Link>
          <Link to="/blog" className="e3-entete-lien">
            Blog
          </Link>
          <Link to="/a-propos" className="e3-entete-lien">
            À propos
          </Link>
          <Link
            to="/connexion"
            className="e3-entete-bouton e3-entete-bouton--contour"
          >
            Connexion
          </Link>
          <Link
            to="/inscription-etablissement"
            className="e3-entete-bouton e3-entete-bouton--plein"
          >
            Inscrivez-vous
          </Link>
        </nav>
      </div>
    </header>
  );
}

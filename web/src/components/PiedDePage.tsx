import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { chargerPiedDePage, PLATEFORMES, type ReseauSocial } from '@/api/pages';
import { Icon } from '@/ds/composants';
import { lienExterneSur } from '@/lib/liens';
import { LIEN_COURRIEL_CONTACT } from '@/lib/contact';

/** Un lien de colonne — même graisse, même couleur, même interligne partout. */
const lienStyle = {
  font: "400 14px/1 'Inter', sans-serif",
  color: '#AFC0D6',
} as const;

const titreColonneStyle = {
  font: "700 12px/1 'Inter', sans-serif",
  letterSpacing: '.6px',
  textTransform: 'uppercase',
  color: '#fff',
  margin: '0 0 16px',
} as const;

/**
 * Pied de page du site public — porté de la maquette.
 *
 * QUATRE COLONNES, PAS TROIS : marque, Parents, Établissements, Aide. La
 * colonne « Aide » porte la FAQ et les pages légales — c'est le seul endroit
 * du site où un visiteur les trouve, et elles sont exigées par la loi 09-08
 * pour un service qui collecte des coordonnées (RG09).
 *
 * LES TROIS PAGES LÉGALES SONT SERVIES PAR LE CMS, comme « À propos » : le
 * lien mène à une page réelle, dont le texte se rédige depuis « Contenu du
 * site » sans livraison. Il reste à l'écrire — il engage l'éditeur du site,
 * et le semis n'y pose que le plan des rubriques.
 */
export function PiedDePage() {
  /**
   * SERVI SUR CHAQUE PAGE PUBLIQUE, donc chargé une fois pour toutes : la
   * requête est mise en cache une heure, sinon le pied de page interrogerait
   * l'API à chaque navigation pour un contenu qui change deux fois par an.
   *
   * SON ÉCHEC NE CASSE RIEN. Les textes de repli ci-dessous sont ceux de la
   * maquette : un pied de page vide sur toutes les pages parce que l'API
   * tousse serait hors de proportion avec l'enjeu.
   */
  const cms = useQuery({
    queryKey: ['pages', 'pied-de-page'],
    queryFn: chargerPiedDePage,
    staleTime: 3_600_000,
  });

  return (
    <footer style={{ background: '#15233A', color: '#fff', marginTop: 0 }}>
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '60px 32px 28px' }}>
        <div className="e3-footer-grille">
          <div>
            {/* Fond navy : c'est la version claire du logo qui s'y lit
                (`ecoles360-logo-dark.png` — « dark » désigne le fond, pas
                l'encre). 44 px, comme la maquette. */}
            <img
              src="/ecoles360-logo-dark.png"
              alt="écoles360 — Annuaires Maroc"
              style={{ height: 44, width: 'auto', display: 'block', marginBottom: 18 }}
            />
            <p
              style={{
                margin: '0 0 20px',
                color: '#AFC0D6',
                font: "400 14px/1.65 'Inter', sans-serif",
                maxWidth: 300,
              }}
            >
              {cms.data?.blocs.signature ??
                'L’annuaire de référence des établissements scolaires privés au Maroc. Recherchez, comparez et contactez en toute confiance.'}
            </p>

            <ReseauxEcoles360 reseaux={cms.data?.blocs.reseaux} />
          </div>

          <div>
            <p style={titreColonneStyle}>Parents</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <Link to="/etablissements" style={lienStyle}>
                Rechercher
              </Link>
              <Link to="/blog" style={lienStyle}>
                Blog
              </Link>
              <Link to="/a-propos" style={lienStyle}>
                À propos
              </Link>
            </div>
          </div>

          <div>
            <p style={titreColonneStyle}>Établissements</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <Link to="/inscription-etablissement" style={lienStyle}>
                Inscrire mon établissement
              </Link>
              <Link to="/inscription-etablissement#formules" style={lienStyle}>
                Formules &amp; tarifs
              </Link>
              <Link to="/connexion" style={lienStyle}>
                Espace pro
              </Link>
            </div>
          </div>

          <div>
            <p style={titreColonneStyle}>Aide</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <Link to="/faq" style={lienStyle}>
                FAQ
              </Link>
              <a href={LIEN_COURRIEL_CONTACT} style={lienStyle}>
                Nous contacter
              </a>
              <Link to="/mentions-legales" style={lienStyle}>
                Mentions légales
              </Link>
              <Link to="/confidentialite" style={lienStyle}>
                Confidentialité
              </Link>
              <Link to="/cookies" style={lienStyle}>
                Cookies
              </Link>
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 44,
            paddingTop: 22,
            borderTop: '1px solid rgba(255,255,255,.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            font: "400 13px/1.5 'Inter', sans-serif",
            color: '#7E8CA0',
          }}
        >
          <span>© {new Date().getFullYear()} écoles360. Tous droits réservés.</span>
          <span>Casablanca, Maroc</span>
        </div>
      </div>
    </footer>
  );
}

/**
 * Les réseaux d'écoles360 — pilotés depuis « Contenu du site ».
 *
 * RIEN TANT QUE RIEN N'EST RENSEIGNÉ, et c'est l'état juste. La maquette
 * dessine six pastilles ; les comptes n'ont pas été fournis. Six pastilles
 * qui ne mènent nulle part valent moins que pas de pastille du tout, et un
 * visiteur qui clique dans le vide perd plus confiance qu'un visiteur qui ne
 * voit rien.
 *
 * LES ADRESSES SONT REFILTRÉES ICI, bien que l'API les valide déjà. Une
 * adresse saisie avant cette validation dormirait en base, et ces liens-ci
 * sont servis sur CHAQUE page du site — c'est le `href` le plus exposé du
 * produit.
 */
function ReseauxEcoles360({ reseaux }: { reseaux: ReseauSocial[] | undefined }) {
  const liens = (reseaux ?? []).flatMap((reseau) => {
    const url = lienExterneSur(reseau.url);
    const connue = PLATEFORMES.find((p) => p.valeur === reseau.plateforme);

    return url && connue ? [{ ...reseau, url, connue }] : [];
  });

  if (liens.length === 0) return null;

  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
      {liens.map((lien) => (
        <a
          key={lien.plateforme}
          href={lien.url}
          target="_blank"
          rel="noopener noreferrer"
          title={lien.libelle ?? lien.connue.libelle}
          aria-label={lien.libelle ?? lien.connue.libelle}
          style={{
            width: 42,
            height: 42,
            borderRadius: 11,
            background: '#1D3557',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Icon name={lien.connue.icone} size={17} color="#fff" />
        </a>
      ))}
    </div>
  );
}

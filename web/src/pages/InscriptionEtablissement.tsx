import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { chargerPageInscription, type PageInscription } from '@/api/pages';
import { FormulaireInscription } from '@/components/FormulaireInscription';
import { FormulesVisibilite } from '@/components/FormulesVisibilite';
import { useConseillerAffiche } from '@/components/MobilierAssistance';
import { Icon } from '@/ds/composants';
import { lienTelephone, lienWhatsApp } from '@/lib/telephone';
import { useTitrePage } from '@/lib/titre';

/** Icône de repli — le jeu n'en compte que 38, une faute de frappe ne doit rien trouer. */
const ICONE_PAR_DEFAUT = 'check-circle';

/**
 * Inscrire son établissement — maquette `isInscription`, livrable 12 §5.
 *
 * C'EST LA PAGE QUI VEND, et elle est désormais pilotée depuis le
 * back-office. Les témoignages de directeurs, les chiffres de résultats et la
 * FAQ étaient écrits en dur ici : invisibles au client, impossibles à
 * corriger sans livraison. Or ce sont exactement les contenus qui
 * vieillissent — un directeur qui change d'établissement, un nombre de
 * parents qui cesse d'être vrai. Un argument commercial faux coûte plus cher
 * que pas d'argument du tout.
 *
 * CHAQUE SECTION SE MASQUE D'ELLE-MÊME quand sa liste est vide. C'est ce qui
 * permet de vider les témoignages depuis l'administration sans laisser un
 * titre seul au milieu de la page, et c'est aussi l'état de départ d'une base
 * semée avant l'ajout d'un bloc.
 *
 * LE FORMULAIRE ET LES FORMULES RESTENT DES COMPOSANTS, pas du contenu : le
 * premier écrit un prospect dans le CRM (RG17), les secondes portent la
 * règle des −10 % sur l'annuel (RG11). Ce n'est pas de l'éditorial, et le
 * confier au CMS laisserait modifier une règle de gestion depuis un champ de
 * texte.
 */
export function InscriptionEtablissement() {
  const page = useQuery({ queryKey: ['pages', 'inscription'], queryFn: chargerPageInscription });
  const blocs = page.data?.blocs;

  useTitrePage(
    'Inscrire mon établissement',
    blocs?.sous_titre ??
      'Référencez votre établissement privé sur écoles360 et recevez les demandes des parents.',
  );

  /**
   * Le formulaire ne s'affiche qu'à la demande.
   *
   * REPLIÉ PAR DÉFAUT, ET C'EST VOULU. Onze champs déroulés sous les deux
   * voies de création écrasent le bloc « On s'occupe de tout par téléphone » :
   * un directeur qui préférerait un appel voit d'abord un mur de saisie et
   * conclut qu'il n'y a pas d'autre chemin. Replié, les deux voies se valent.
   *
   * IL NE SE REFERME JAMAIS une fois ouvert — y compris si l'on reclique.
   * Le refermer sous les doigts de quelqu'un qui a commencé à le remplir
   * effacerait sa saisie.
   */
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);

  const versFormulaire = () => {
    setFormulaireOuvert(true);
    // Au prochain rendu : la section n'existe pas encore dans le DOM.
    window.setTimeout(
      () => document.getElementById('formulaire')?.scrollIntoView({ behavior: 'smooth' }),
      0,
    );
  };

  return (
    <>
      <Heros
        accroche={blocs?.accroche}
        sousTitre={blocs?.sous_titre}
        onCommencer={versFormulaire}
      />

      <Avantages avantages={blocs?.avantages} />

      <FormulesVisibilite onChoisir={versFormulaire} />

      <Etapes etapes={blocs?.etapes} />

      <CreerMaFiche onFormulaire={versFormulaire} />

      {formulaireOuvert && <FormulaireInscription />}

      <Chiffres chiffres={blocs?.chiffres} />

      <Temoignages temoignages={blocs?.temoignages} />

      <Faq questions={blocs?.faq} />
    </>
  );
}

/**
 * L'accroche, sur fond marine, avec sa photo de classe.
 *
 * LA PHOTO VIENT DU DOSSIER `heros/`, celui des types d'établissement. Ce
 * dossier est ignoré par Git (voir `CLAUDE.md`) : sur un poste qui ne l'a
 * pas, l'image manque et le bloc reste lisible — c'est pourquoi le texte ne
 * passe jamais par-dessus elle.
 */
function Heros({
  accroche,
  sousTitre,
  onCommencer,
}: {
  accroche: string | undefined;
  sousTitre: string | undefined;
  onCommencer: () => void;
}) {
  return (
    <div style={{ background: '#1D3557', position: 'relative', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          right: -110,
          top: -110,
          width: 360,
          height: 360,
          borderRadius: '50%',
          background: 'rgba(230,57,70,.12)',
        }}
      />
      <div
        className="conteneur e-2col"
        style={{ position: 'relative', padding: '56px 0 64px', alignItems: 'center' }}
      >
        <div style={{ minWidth: 0 }}>
          <span
            style={{
              display: 'inline-block',
              background: 'rgba(255,255,255,.1)',
              border: '1px solid rgba(255,255,255,.18)',
              color: '#fff',
              font: "600 12px/1 'Inter', sans-serif",
              letterSpacing: '.6px',
              textTransform: 'uppercase',
              padding: '8px 15px',
              borderRadius: 20,
              marginBottom: 22,
            }}
          >
            Espace établissements
          </span>

          <h1
            style={{
              margin: 0,
              color: '#fff',
              font: "800 44px/1.12 'Inter', sans-serif",
              letterSpacing: '-1.2px',
            }}
          >
            {/* « écoles360 » porte son 360 en rouge, comme partout ailleurs. */}
            {accroche ? <AccrocheColoree texte={accroche} /> : 'Référencez votre établissement'}
          </h1>

          <p
            style={{
              margin: '20px 0 30px',
              color: '#C6D2E2',
              font: "400 16px/1.65 'Inter', sans-serif",
              maxWidth: 520,
            }}
          >
            {sousTitre}
          </p>

          <button type="button" onClick={onCommencer} style={boutonRouge}>
            Commencer l&rsquo;inscription
          </button>
        </div>

        <img
          src="/heros/lycee.jpg"
          alt=""
          style={{
            width: '100%',
            height: 300,
            objectFit: 'cover',
            borderRadius: 16,
            display: 'block',
          }}
        />
      </div>
    </div>
  );
}

/**
 * Met « 360 » en rouge dans l'accroche.
 *
 * PAR DÉCOUPAGE, PAS PAR `dangerouslySetInnerHTML` : le texte vient du CMS,
 * donc d'un champ de saisie. Y injecter du HTML ferait de l'écran
 * d'administration une porte d'entrée pour du balisage arbitraire sur la page
 * publique.
 */
function AccrocheColoree({ texte }: { texte: string }) {
  const rang = texte.indexOf('360');

  if (rang === -1) return <>{texte}</>;

  return (
    <>
      {texte.slice(0, rang)}
      <span style={{ color: '#E63946' }}>360</span>
      {texte.slice(rang + 3)}
    </>
  );
}

function Avantages({ avantages }: { avantages: PageInscription['blocs']['avantages'] }) {
  if (!avantages?.length) return null;

  return (
    <div className="conteneur" style={{ padding: '44px 0 8px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
          gap: 18,
        }}
      >
        {avantages.map((avantage) => (
          <div key={avantage.titre} style={carte}>
            <span
              style={{
                width: 48,
                height: 48,
                borderRadius: 13,
                background: '#FDE8EA',
                display: 'grid',
                placeItems: 'center',
                marginBottom: 16,
              }}
            >
              <Icon name={avantage.icone || ICONE_PAR_DEFAUT} size={21} color="#E63946" />
            </span>
            <h3 style={{ margin: '0 0 8px', font: "700 16.5px/1.3 'Inter', sans-serif" }}>
              {avantage.titre}
            </h3>
            <p style={texteDoux}>{avantage.texte}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Etapes({ etapes }: { etapes: PageInscription['blocs']['etapes'] }) {
  if (!etapes?.length) return null;

  return (
    <div className="conteneur" style={{ padding: '28px 0' }}>
      <div style={{ ...carte, padding: '32px 34px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(auto-fit, minmax(240px, 1fr))`,
            gap: 26,
          }}
        >
          {etapes.map((etape, rang) => (
            <div key={etape.titre}>
              <span
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '50%',
                  background: '#1D3557',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  font: "800 17px/1 'Inter', sans-serif",
                  marginBottom: 15,
                }}
              >
                {rang + 1}
              </span>
              <h3 style={{ margin: '0 0 7px', font: "700 16.5px/1.3 'Inter', sans-serif" }}>
                {etape.titre}
              </h3>
              <p style={texteDoux}>{etape.texte}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * « Créer ma fiche établissement » — les deux voies de la maquette.
 *
 * LE NUMÉRO VIENT DES CONSEILLERS, PAS D'UNE CONSTANTE. Il y avait ici
 * « +212 5 22 00 00 00 », qui ne sonne nulle part : un directeur l'aurait
 * composé. Sans conseiller en base, la carte du téléphone disparaît — mieux
 * vaut une seule voie qui répond que deux dont l'une raccroche.
 */
function CreerMaFiche({ onFormulaire }: { onFormulaire: () => void }) {
  const { conseiller, numero } = useConseillerAffiche();

  return (
    <div className="conteneur" style={{ padding: '36px 0 8px' }}>
      <h2
        style={{
          margin: '0 0 8px',
          textAlign: 'center',
          font: "800 28px/1.2 'Inter', sans-serif",
          letterSpacing: '-0.6px',
        }}
      >
        Créer ma fiche établissement
      </h2>
      <p style={{ ...texteDoux, textAlign: 'center', marginBottom: 26 }}>
        Deux façons de démarrer — choisissez celle qui vous convient.
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 18,
          maxWidth: 880,
          margin: '0 auto',
        }}
      >
        {numero && (
          <div style={{ ...carte, background: '#1D3557', border: 'none' }}>
            <span
              style={{
                width: 48,
                height: 48,
                borderRadius: 13,
                background: 'rgba(255,255,255,.1)',
                display: 'grid',
                placeItems: 'center',
                marginBottom: 16,
              }}
            >
              <Icon name="phone" size={20} color="#fff" />
            </span>
            <h3 style={{ margin: '0 0 9px', color: '#fff', font: "700 17px/1.3 'Inter', sans-serif" }}>
              On s&rsquo;occupe de tout par téléphone
            </h3>
            <p style={{ ...texteDoux, color: '#C6D2E2' }}>
              Appelez-nous : notre équipe crée votre fiche avec vous et vous fait bénéficier de
              l&rsquo;offre adaptée à votre établissement.
            </p>
            <div
              style={{
                margin: '16px 0 4px',
                color: '#fff',
                font: "800 25px/1 'Inter', sans-serif",
                letterSpacing: '-0.5px',
              }}
            >
              {numero}
            </div>
            {conseiller?.nom && (
              <div style={{ color: '#9FB3CE', fontSize: 12.5, marginBottom: 16 }}>
                Votre conseiller : <strong style={{ color: '#fff' }}>{conseiller.nom}</strong>
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a href={lienTelephone(numero)} style={boutonRouge}>
                Appeler maintenant
              </a>
              <a href={lienWhatsApp(numero)} style={{ ...boutonRouge, background: '#25A366' }}>
                WhatsApp
              </a>
            </div>
            <p style={{ color: '#8FA4C0', fontSize: 12, marginTop: 14, marginBottom: 0 }}>
              Du lundi au samedi, de 9h à 18h.
            </p>
          </div>
        )}

        <div style={carte}>
          <span
            style={{
              width: 48,
              height: 48,
              borderRadius: 13,
              background: '#EDF1F7',
              display: 'grid',
              placeItems: 'center',
              marginBottom: 16,
            }}
          >
            <Icon name="pencil" size={20} color="#1D3557" />
          </span>
          <h3 style={{ margin: '0 0 9px', font: "700 17px/1.3 'Inter', sans-serif" }}>
            Vous préférez écrire ?
          </h3>
          <p style={texteDoux}>
            Remplissez le formulaire : notre équipe vous recontacte le plus tôt possible pour
            finaliser votre fiche et la formule souhaitée.
          </p>
          <p
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              color: '#1F7A45',
              fontSize: 13,
              margin: '14px 0 18px',
            }}
          >
            <Icon name="check" size={15} color="#1F7A45" />
            Réponse sous 24 h ouvrées
          </p>
          <button
            type="button"
            onClick={onFormulaire}
            style={{
              ...boutonRouge,
              background: '#fff',
              color: '#1A1A1A',
              border: '1px solid #D4DAE2',
            }}
          >
            Remplir le formulaire
          </button>
        </div>
      </div>
    </div>
  );
}

function Chiffres({ chiffres }: { chiffres: PageInscription['blocs']['chiffres'] }) {
  if (!chiffres?.length) return null;

  return (
    <div className="conteneur" style={{ padding: '12px 0 8px' }}>
      <div
        style={{
          background: '#1D3557',
          borderRadius: 16,
          padding: '34px 30px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 24,
        }}
      >
        {chiffres.map((chiffre) => (
          <div key={chiffre.libelle}>
            <div
              style={{
                color: '#fff',
                font: "800 33px/1 'Inter', sans-serif",
                letterSpacing: '-1px',
                marginBottom: 8,
              }}
            >
              {chiffre.valeur}
            </div>
            <div style={{ color: '#9FB3CE', font: "400 13.5px/1.5 'Inter', sans-serif" }}>
              {chiffre.libelle}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Les initiales d'un nom — « Rachid A. » donne « RA ». */
function initiales(nom: string): string {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]?.toUpperCase() ?? '')
    .join('');
}

/** Trois teintes qui tournent — celles de la maquette, dans son ordre. */
const TEINTES = ['#1D3557', '#E63946', '#2E9E5B'];

function Temoignages({ temoignages }: { temoignages: PageInscription['blocs']['temoignages'] }) {
  if (!temoignages?.length) return null;

  return (
    <div className="conteneur" style={{ padding: '44px 0 8px' }}>
      <p
        style={{
          textAlign: 'center',
          color: '#E63946',
          font: "700 12.5px/1 'Inter', sans-serif",
          letterSpacing: '.8px',
          textTransform: 'uppercase',
          margin: '0 0 10px',
        }}
      >
        Ils nous font confiance
      </p>
      <h2
        style={{
          margin: '0 0 28px',
          textAlign: 'center',
          font: "800 28px/1.2 'Inter', sans-serif",
          letterSpacing: '-0.6px',
        }}
      >
        La parole aux directeurs
      </h2>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: 18,
        }}
      >
        {temoignages.map((temoignage, rang) => (
          <figure key={temoignage.nom} style={{ ...carte, margin: 0 }}>
            <div style={{ display: 'flex', gap: 3, marginBottom: 14 }}>
              {[0, 1, 2, 3, 4].map((etoile) => (
                <Icon key={etoile} name="star" size={15} color="#E9A23B" />
              ))}
            </div>
            <blockquote style={{ margin: '0 0 18px', ...texteDoux, color: '#3A424E' }}>
              « {temoignage.texte} »
            </blockquote>
            <figcaption style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  background: TEINTES[rang % TEINTES.length],
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                  font: "700 13px/1 'Inter', sans-serif",
                  flex: 'none',
                }}
              >
                {initiales(temoignage.nom)}
              </span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', font: "700 14px/1.3 'Inter', sans-serif" }}>
                  {temoignage.nom}
                </span>
                <span style={{ display: 'block', fontSize: 12.5, color: '#9AA3AF' }}>
                  {temoignage.fonction}
                </span>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

function Faq({ questions }: { questions: PageInscription['blocs']['faq'] }) {
  // Une seule ouverte à la fois, la première au chargement — comme la maquette.
  const [ouverte, setOuverte] = useState(0);

  if (!questions?.length) return null;

  return (
    <div className="conteneur" style={{ padding: '44px 0 60px' }}>
      <h2
        style={{
          margin: '0 0 26px',
          textAlign: 'center',
          font: "800 28px/1.2 'Inter', sans-serif",
          letterSpacing: '-0.6px',
        }}
      >
        Questions fréquentes
      </h2>

      <div style={{ maxWidth: 840, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {questions.map((item, rang) => {
          const ouvert = ouverte === rang;

          return (
            <div key={item.question} style={{ ...carte, padding: 0, overflow: 'hidden' }}>
              <button
                type="button"
                aria-expanded={ouvert}
                onClick={() => setOuverte(ouvert ? -1 : rang)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  border: 0,
                  background: 'none',
                  cursor: 'pointer',
                  padding: '20px 24px',
                  textAlign: 'left',
                  font: "700 15.5px/1.4 'Inter', sans-serif",
                  color: '#1A1A1A',
                  fontFamily: 'inherit',
                }}
              >
                {item.question}
                <span style={{ color: '#E63946', font: "400 22px/1 'Inter', sans-serif", flex: 'none' }}>
                  {ouvert ? '−' : '+'}
                </span>
              </button>
              {ouvert && (
                <p style={{ ...texteDoux, margin: 0, padding: '0 24px 22px' }}>{item.reponse}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const carte: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #EAE6DE',
  borderRadius: 14,
  padding: '24px 26px',
};

const texteDoux: React.CSSProperties = {
  font: "400 14px/1.65 'Inter', sans-serif",
  color: '#5A6472',
  margin: 0,
};

const boutonRouge: React.CSSProperties = {
  display: 'inline-block',
  background: '#E63946',
  color: '#fff',
  font: "700 14.5px/1 'Inter', sans-serif",
  fontFamily: 'inherit',
  border: 0,
  borderRadius: 11,
  padding: '15px 26px',
  cursor: 'pointer',
  textDecoration: 'none',
};

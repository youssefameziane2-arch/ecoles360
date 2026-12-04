import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import {
  basculerStatutPersonnel,
  chargerParametresFacturation,
  CLE_CACHE_PARAMETRES,
  enregistrerParametreFacturation,
  modifierCompte,
  PLANCHER_ABONNEMENT,
  PLANCHER_VUE,
  supprimerCompte,
} from '@/api/admin';
import { chargerCommerciaux, type CommercialAdmin } from '@/api/crm';
import { Champ } from '@/components/Champs';
import { AvecIdentite, CoquilleEspace } from '@/components/CoquilleEspace';
import { CreationCompte } from '@/components/CreationCompte';
import { Badge, Button, EmptyState, Toast } from '@/ds/composants';
import { formaterMad } from '@/lib/formats';
import { useTitrePage } from '@/lib/titre';

/** Les colonnes de `CommercialAdmin` qui portent un montant, et elles seules. */
type MontantCommercial = {
  [Cle in keyof CommercialAdmin]: Cle extends `ca_${string}` | `commissions_${string}`
    ? Cle
    : never;
}[keyof CommercialAdmin];

/** Les deux premières lettres du nom, comme la maquette les pose. */
function initiales(nom: string): string {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Commerciaux — écran `isAdminCommerciaux` de la maquette.
 *
 * LES COMPTES SUSPENDUS Y FIGURENT, et c'est volontaire : un commercial
 * suspendu garde ses prospects et ses commissions. Les masquer ferait
 * disparaître des dossiers du décompte et de l'argent dû de la liste des
 * choses à payer — exactement ce qu'on ne veut pas perdre de vue.
 *
 * LES TROIS COLONNES DE CHIFFRE D'AFFAIRES NE SONT ARRIVÉES QUE LE 12 OCTOBRE
 * 2026, et la première pour une raison de fond : « CA — recherche (parents) »
 * facture les vues de la page profil (RG12), que rien ne comptait avant
 * (B-62). Affichée à zéro, elle se lisait comme un commercial qui ne vend pas.
 *
 * LA PHRASE DE LA MAQUETTE SUR LA COMMISSION N'A PAS ÉTÉ REPRISE. Elle annonce
 * qu'elle est « créditée automatiquement à l'encaissement, sans validation
 * supplémentaire » ; la RG18 dit l'inverse — « calculée à la facturation,
 * réglée seulement après validation Direction ». La règle vient du livrable,
 * la phrase d'écran est une accroche : l'écran dit donc ce que le code fait, et
 * montre les trois états séparément (B-63).
 */
export function CommerciauxAdmin() {
  useTitrePage('Commerciaux');

  return (
    <AvecIdentite
      role={['superadmin']}
      rendu={(identite) => (
        <CoquilleEspace
          identite={identite}
          titre="Commerciaux"
          sousTitre="Portefeuilles, chiffre d’affaires et commissions"
        >
          <Contenu />
        </CoquilleEspace>
      )}
    />
  );
}

function Contenu() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; texte: string } | null>(null);

  const commerciaux = useQuery({ queryKey: ['admin', 'commerciaux'], queryFn: chargerCommerciaux });

  const rafraichir = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'commerciaux'] });
    // La bannière d'aide du site public n'annonce que les conseillers actifs
    // qui ont un téléphone : suspendre ou modifier une ligne la change.
    void queryClient.invalidateQueries({ queryKey: ['conseillers'] });
  };

  const echec = (erreur: unknown, repli: string) =>
    setMessage({ tone: 'error', texte: erreur instanceof ApiError ? erreur.message : repli });

  if (commerciaux.isPending) return <p style={texteDoux}>Chargement…</p>;

  const actifs = (commerciaux.data ?? []).filter((c) => c.statut === 'actif').length;

  /**
   * TYPÉ SUR LES SEULES COLONNES DE MONTANT. L'API les sérialise en chaînes —
   * `Decimal` n'est pas un nombre JavaScript — et un `keyof` large aurait
   * laissé passer `name`, qui aurait sommé des `NaN` sans que rien ne le dise.
   */
  const total = (champ: MontantCommercial) =>
    (commerciaux.data ?? []).reduce((somme, c) => somme + Number(c[champ]), 0);

  /**
   * « COMMISSIONS DUES » = CE QUI N'EST PAS ENCORE RÉGLÉ, à valider comprise
   * (RG18). Ne compter que les validées sous-estimerait la dette du jour où la
   * Direction les regardera ; compter les réglées la gonflerait d'argent déjà
   * sorti.
   */
  const dues = total('commissions_a_valider_mad') + total('commissions_validees_mad');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {message && (
        <Toast
          tone={message.tone}
          title={message.tone === 'success' ? 'Fait' : 'Refusé'}
          message={message.texte}
          onClose={() => setMessage(null)}
        />
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 16,
          alignItems: 'stretch',
        }}
      >
        <div
          style={{
            background: '#15233A',
            borderRadius: 14,
            padding: '20px 22px',
            color: '#fff',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ fontSize: 12.5, color: '#9DB0CE' }}>
            Chiffre d’affaires généré par l’équipe
          </div>
          <div
            style={{
              font: "800 30px/1.1 'Inter', sans-serif",
              letterSpacing: '-1px',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formaterMad(total('ca_total_ht'))}
          </div>
          <div style={{ fontSize: 12.5, color: '#9DB0CE' }}>
            Commissions dues : <strong style={{ color: '#fff' }}>{formaterMad(dues)}</strong> ·{' '}
            {actifs} commercial{actifs > 1 ? '(aux)' : ''} actif{actifs > 1 ? 's' : ''}
          </div>
          <div style={{ fontSize: 11.5, color: '#7E93B5', marginTop: 6, lineHeight: 1.5 }}>
            Hors taxe, sur les factures émises. Les commissions dues incluent celles qui attendent
            votre validation (RG18).
          </div>
        </div>

        <Planchers onMessage={setMessage} />
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ ...texteDoux, fontSize: 13.5, maxWidth: 560 }}>
          Ajoutez, modifiez ou retirez vos commerciaux. La commission est un pourcentage du chiffre
          d’affaires généré : elle naît à l’émission de la facture et vous reste à valider avant
          règlement (RG18).
        </div>
        <CreationCompte role="commercial" />
      </div>

      {commerciaux.data?.length === 0 && (
        <div style={{ background: '#fff', border: '1px solid #EAE6DE', borderRadius: 16 }}>
          <EmptyState
            icon="briefcase"
            title="Aucun commercial"
            description="Créez le premier compte ci-dessus. Sans ligne téléphonique, il n’apparaîtra pas sur la bannière d’aide du site."
          />
        </div>
      )}

      {commerciaux.data?.map((commercial) => (
        <Carte
          key={commercial.id}
          commercial={commercial}
          onFait={(texte) => {
            setMessage({ tone: 'success', texte });
            rafraichir();
          }}
          onEchec={echec}
        />
      ))}

      {(commerciaux.data?.length ?? 0) > 0 && (
        <p style={{ ...texteDoux, fontSize: 12.5 }}>
          Les comptes suspendus restent dans cette liste : ils gardent leurs dossiers et leurs
          commissions. Confier ou retirer un dossier se fait depuis « CRM Clients ».
        </p>
      )}
    </div>
  );
}

/**
 * « Planchers de tarification » — la carte de droite de la maquette.
 *
 * SEULE L'ADMINISTRATION LES DÉPLACE, et c'est la décision du client du
 * 12 octobre 2026. Ils vivent donc dans `parametres_facturation`, dont la
 * route d'écriture est déjà réservée au `superadmin` : le commercial, lui, se
 * heurte à la borne au moment de saisir un tarif, sans pouvoir la bouger.
 *
 * À ZÉRO, AUCUNE BORNE N'EST APPLIQUÉE, et l'écran le dit. Le client a
 * confirmé le principe du plancher, pas son montant (B-64) : y semer une
 * valeur aurait fixé le prix plancher de l'offre à sa place.
 */
function Planchers({
  onMessage,
}: {
  onMessage: (message: { tone: 'success' | 'error'; texte: string }) => void;
}) {
  const parametres = useQuery({
    queryKey: CLE_CACHE_PARAMETRES,
    queryFn: chargerParametresFacturation,
  });

  const valeurDe = (cle: string) =>
    parametres.data?.find((parametre) => parametre.cle === cle)?.valeur ?? '';

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #EAE6DE',
        borderRadius: 14,
        padding: '20px 22px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div>
        <div style={{ font: "700 14px/1.3 'Inter', sans-serif" }}>Planchers de tarification</div>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#9AA3AF', lineHeight: 1.45 }}>
          Minimums imposés aux commerciaux. Au-dessus, ils peuvent ajouter des options ou majorer le
          prix.
        </p>
      </div>

      {parametres.isPending && <p style={texteDoux}>Chargement…</p>}

      {parametres.data && (
        <>
          <Plancher
            cle={PLANCHER_ABONNEMENT}
            label="Plancher abonnement mensuel"
            unite="MAD / mois"
            valeur={valeurDe(PLANCHER_ABONNEMENT)}
            onMessage={onMessage}
          />
          <Plancher
            cle={PLANCHER_VUE}
            label="Plancher paiement à la vue"
            unite="MAD / vue"
            valeur={valeurDe(PLANCHER_VUE)}
            onMessage={onMessage}
          />

          <div style={{ fontSize: 11.5, color: '#9AA3AF', lineHeight: 1.5 }}>
            {resume(valeurDe(PLANCHER_ABONNEMENT), 'HT / mois minimum pour un abonnement')} ·{' '}
            {resume(valeurDe(PLANCHER_VUE), 'HT / vue minimum')}
          </div>
        </>
      )}
    </div>
  );
}

/** « 0 » n'est pas un plancher de zéro dirham : c'est l'absence de plancher. */
function resume(valeur: string, suite: string): string {
  const montant = Number(valeur);

  return montant > 0 ? `${formaterMad(montant)} ${suite}` : 'Aucune borne basse';
}

function Plancher({
  cle,
  label,
  unite,
  valeur,
  onMessage,
}: {
  cle: string;
  label: string;
  unite: string;
  valeur: string;
  onMessage: (message: { tone: 'success' | 'error'; texte: string }) => void;
}) {
  const queryClient = useQueryClient();
  const [saisie, setSaisie] = useState(valeur);

  const enregistrement = useMutation({
    mutationFn: () => enregistrerParametreFacturation(cle, saisie.trim()),
    onSuccess: () => {
      onMessage({ tone: 'success', texte: `« ${label} » mis à jour.` });
      void queryClient.invalidateQueries({ queryKey: CLE_CACHE_PARAMETRES });
    },
    onError: (erreur: unknown) =>
      onMessage({
        tone: 'error',
        texte: erreur instanceof ApiError ? erreur.message : 'L’enregistrement a échoué.',
      }),
  });

  const modifie = saisie.trim() !== valeur;

  return (
    <form
      onSubmit={(evenement) => {
        evenement.preventDefault();
        if (modifie) enregistrement.mutate();
      }}
    >
      <label
        style={{
          display: 'block',
          font: "700 11px/1.3 'Inter', sans-serif",
          letterSpacing: '.04em',
          textTransform: 'uppercase',
          color: '#5A6472',
          marginBottom: 6,
        }}
      >
        {label}
      </label>

      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            value={saisie}
            onChange={(evenement) => setSaisie(evenement.target.value)}
            inputMode="numeric"
            aria-label={label}
            style={{
              width: '100%',
              border: '1px solid #E1E5EA',
              borderRadius: 10,
              font: "700 14px/1.2 'Inter', sans-serif",
              padding: '11px 92px 11px 13px',
              boxSizing: 'border-box',
              fontFamily: 'inherit',
              outline: 'none',
            }}
          />
          <span
            aria-hidden
            style={{
              position: 'absolute',
              right: 13,
              top: '50%',
              transform: 'translateY(-50%)',
              font: "600 12px/1 'Inter', sans-serif",
              color: '#9AA3AF',
            }}
          >
            {unite}
          </span>
        </div>

        {modifie && (
          <Button type="submit" size="sm" disabled={enregistrement.isPending}>
            {enregistrement.isPending ? '…' : 'Poser'}
          </Button>
        )}
      </div>
    </form>
  );
}

function Carte({
  commercial,
  onFait,
  onEchec,
}: {
  commercial: CommercialAdmin;
  onFait: (texte: string) => void;
  onEchec: (erreur: unknown, repli: string) => void;
}) {
  const [edition, setEdition] = useState(false);
  const suspendu = commercial.statut === 'suspendu';

  const statut = useMutation({
    mutationFn: () => basculerStatutPersonnel(commercial.id, !suspendu),
    onSuccess: () =>
      onFait(
        suspendu
          ? `${commercial.name} est réactivé.`
          : `${commercial.name} est suspendu — ses sessions sont closes (RG25).`,
      ),
    onError: (erreur) => onEchec(erreur, 'Le changement de statut a échoué.'),
  });

  const suppression = useMutation({
    mutationFn: () => supprimerCompte(commercial.id),
    onSuccess: () => onFait(`Le compte de ${commercial.name} est supprimé.`),
    onError: (erreur) => onEchec(erreur, 'La suppression a échoué.'),
  });

  const occupe = statut.isPending || suppression.isPending;

  const chiffres = [
    {
      label: 'CA — recherche (parents)',
      valeur: formaterMad(Number(commercial.ca_recherche_ht)),
      aide: 'Vues de la page profil facturées (RG12).',
    },
    {
      label: 'CA — abonnements',
      valeur: formaterMad(Number(commercial.ca_abonnements_ht)),
    },
    {
      label: 'CA total généré',
      valeur: formaterMad(Number(commercial.ca_total_ht)),
      couleur: '#1D3557',
      // LA TROISIÈME ORIGINE N'A PAS DE COLONNE DANS LA MAQUETTE, mais le
      // schéma la connaît : sans cette mention, le total dépasserait la somme
      // des deux colonnes sans que rien ne l'explique.
      aide:
        Number(commercial.ca_autres_ht) > 0
          ? `dont ${formaterMad(Number(commercial.ca_autres_ht))} de sponsoring`
          : undefined,
    },
    {
      label: `Commission (${commercial.commission_pct_effectif} %)`,
      valeur: formaterMad(
        Number(commercial.commissions_validees_mad) + Number(commercial.commissions_reglees_mad),
      ),
      couleur: '#2E9E5B',
      aide:
        Number(commercial.commissions_a_valider_mad) > 0
          ? `${formaterMad(Number(commercial.commissions_a_valider_mad))} à valider`
          : undefined,
      aideCouleur: '#B57708',
    },
  ];

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #EAE6DE',
        borderLeft: suspendu ? '4px solid #C42B38' : '1px solid #EAE6DE',
        borderRadius: 14,
        padding: '20px 22px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 13, flexWrap: 'wrap' }}>
        <span
          aria-hidden
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: '#1D3557',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            font: "700 15px/1 'Inter', sans-serif",
            flex: 'none',
          }}
        >
          {initiales(commercial.name)}
        </span>

        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ font: "700 15px/1.3 'Inter', sans-serif" }}>{commercial.name}</div>
          <div style={{ fontSize: 12.5, color: '#9AA3AF' }}>
            {commercial.telephone ? `${commercial.telephone} · ` : ''}
            {commercial.email}
          </div>
        </div>

        <span
          title={
            commercial.commission_pct === null
              ? 'Taux global — ce compte n’a rien négocié (RG18).'
              : 'Taux propre à ce commercial (RG18).'
          }
          style={{
            background: '#E7EDF5',
            color: '#1D3557',
            font: "800 12px/1 'Inter', sans-serif",
            padding: '6px 12px',
            borderRadius: 8,
            whiteSpace: 'nowrap',
          }}
        >
          Commission {commercial.commission_pct_effectif} %
          {commercial.commission_pct === null && (
            <span style={{ fontWeight: 600, color: '#5A6472' }}> (global)</span>
          )}
        </span>

        {suspendu ? <Badge tone="red">Suspendu</Badge> : <Badge tone="green">Actif</Badge>}

        <Button variant="outline" size="sm" onClick={() => setEdition((ouvert) => !ouvert)}>
          {edition ? 'Fermer' : 'Modifier'}
        </Button>

        <Button
          variant={suspendu ? 'success' : 'ghost'}
          size="sm"
          disabled={occupe}
          onClick={() => statut.mutate()}
        >
          {suspendu ? 'Réactiver' : 'Désactiver'}
        </Button>

        {/*
          LA CORBEILLE NE RETIRE QU'UN COMPTE CRÉÉ PAR ERREUR. Dès qu'il porte
          des commissions ou des relances, l'API refuse en 409 et dit de le
          suspendre — son historique doit rester rattaché à quelqu'un (B-65).
        */}
        <button
          type="button"
          title="Retirer ce compte"
          aria-label={`Retirer le compte de ${commercial.name}`}
          disabled={occupe}
          onClick={() => {
            if (!window.confirm(`Retirer le compte de ${commercial.name} ?`)) return;
            suppression.mutate();
          }}
          style={{
            border: 'none',
            background: 'transparent',
            color: '#C8313F',
            display: 'flex',
            cursor: occupe ? 'default' : 'pointer',
            padding: 4,
          }}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          </svg>
        </button>
      </div>

      {edition && (
        <Edition
          commercial={commercial}
          onFait={(texte) => {
            setEdition(false);
            onFait(texte);
          }}
          onEchec={onEchec}
        />
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 12,
          borderTop: '1px solid #F1ECE3',
          marginTop: 15,
          paddingTop: 15,
        }}
      >
        {chiffres.map((chiffre) => (
          <div key={chiffre.label}>
            <div
              style={{
                font: "700 11px/1.3 'Inter', sans-serif",
                letterSpacing: '.04em',
                textTransform: 'uppercase',
                color: '#9AA3AF',
              }}
            >
              {chiffre.label}
            </div>
            <div
              style={{
                font: "800 16px/1.3 'Inter', sans-serif",
                color: chiffre.couleur ?? '#1A1A1A',
                fontVariantNumeric: 'tabular-nums',
                marginTop: 3,
              }}
            >
              {chiffre.valeur}
            </div>
            {chiffre.aide && (
              <div style={{ fontSize: 11, color: chiffre.aideCouleur ?? '#9AA3AF', marginTop: 2 }}>
                {chiffre.aide}
              </div>
            )}
          </div>
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          gap: 18,
          flexWrap: 'wrap',
          marginTop: 12,
          fontSize: 12,
          color: '#9AA3AF',
        }}
      >
        <span>
          Portefeuille <strong style={{ color: '#3A424E' }}>{commercial.prospects}</strong>
        </span>
        <span>
          Transformés <strong style={{ color: '#3A424E' }}>{commercial.transformes}</strong>
        </span>
        <span style={{ color: commercial.relances_dues > 0 ? '#C42B38' : undefined }}>
          Relances dues <strong>{commercial.relances_dues}</strong>
        </span>
        {!commercial.telephone && (
          <span style={{ color: '#B57708' }}>
            Sans ligne — n’apparaît pas sur la bannière d’aide du site
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Le formulaire du bouton « Modifier ».
 *
 * LE TAUX VIDE RAMÈNE AU PARAMÈTRE GLOBAL, et ce n'est pas la même chose que
 * zéro — zéro veut dire « aucune commission », et c'est une décision. Le champ
 * le dit, parce que rien dans l'interface ne distinguerait les deux autrement.
 */
function Edition({
  commercial,
  onFait,
  onEchec,
}: {
  commercial: CommercialAdmin;
  onFait: (texte: string) => void;
  onEchec: (erreur: unknown, repli: string) => void;
}) {
  const [nom, setNom] = useState(commercial.name);
  const [email, setEmail] = useState(commercial.email);
  const [telephone, setTelephone] = useState(commercial.telephone ?? '');
  const [taux, setTaux] = useState(
    commercial.commission_pct === null ? '' : String(commercial.commission_pct),
  );

  const enregistrement = useMutation({
    mutationFn: () =>
      modifierCompte(commercial.id, {
        nom: nom.trim(),
        email: email.trim(),
        telephone: telephone.trim() || null,
        commission_pct: taux.trim() === '' ? null : Number(taux),
      }),
    onSuccess: () => onFait(`${nom.trim()} est à jour.`),
    onError: (erreur) => onEchec(erreur, 'La modification a échoué.'),
  });

  return (
    <form
      onSubmit={(evenement) => {
        evenement.preventDefault();
        enregistrement.mutate();
      }}
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: 12,
        alignItems: 'start',
        marginTop: 16,
        paddingTop: 15,
        borderTop: '1px solid #F1ECE3',
      }}
    >
      <Champ label="Nom du titulaire" valeur={nom} onChange={setNom} requis />
      <Champ label="Adresse e-mail" valeur={email} onChange={setEmail} type="email" requis />
      <Champ
        label="Ligne directe"
        valeur={telephone}
        onChange={setTelephone}
        placeholder="06 61 07 27 77"
        aide="Vide : le conseiller disparaît de la bannière d’aide du site."
      />
      <Champ
        label="Taux de commission (%)"
        valeur={taux}
        onChange={setTaux}
        placeholder="laisser vide pour le taux global"
        aide="Vide suit le taux global ; 0 signifie aucune commission."
      />

      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="submit" size="sm" disabled={enregistrement.isPending}>
          {enregistrement.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </div>

      <p style={{ ...texteDoux, fontSize: 11.5, gridColumn: '1 / -1', margin: 0 }}>
        Changer l’adresse e-mail <strong>ferme les sessions en cours</strong> : c’est l’identifiant
        de connexion. Le rôle, le statut et le mot de passe ont chacun leur geste.
      </p>
    </form>
  );
}

const texteDoux: React.CSSProperties = {
  font: "400 14px/1.6 'Inter', sans-serif",
  color: '#5A6472',
  margin: 0,
};

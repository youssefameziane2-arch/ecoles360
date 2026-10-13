import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import {
  basculerPortee,
  basculerStatutCompte,
  chargerEtablissementsAdmin,
  chargerSecretariat,
  EFFET_PORTEE,
  LIBELLE_PORTEE,
  modifierCompte,
  reinitialiserMotDePasse,
  supprimerCompte,
  type CompteSecretariat,
  type PorteeDeleguee,
} from '@/api/admin';
import { Champ } from '@/components/Champs';
import { AvecIdentite, CoquilleEspace } from '@/components/CoquilleEspace';
import { CreationCompte } from '@/components/CreationCompte';
import { Badge, Button, PermissionToggle, Toast } from '@/ds/composants';
import { formaterDate } from '@/lib/formats';
import { useTitrePage } from '@/lib/titre';

const PORTEES: PorteeDeleguee[] = ['fiches', 'contacts', 'avis', 'blog'];

/** Les trois filtres de `uStatusFilterChips`, dans l'ordre de la maquette. */
const FILTRES = [
  { cle: 'tous', libelle: 'Tous' },
  { cle: 'actif', libelle: 'Actifs' },
  { cle: 'suspendu', libelle: 'Suspendus' },
] as const;

type Filtre = (typeof FILTRES)[number]['cle'];

/**
 * La couleur de la pastille d'initiales — `{{ u.bg }}` de la maquette.
 *
 * DÉRIVÉE DU NOM, donc stable d'un chargement à l'autre : un compte qui
 * changerait de couleur à chaque rendu se reconnaîtrait moins bien qu'avec une
 * seule couleur pour tous.
 */
const PASTILLES = ['#1D3557', '#2E9E5B', '#B57708', '#7B4FA8', '#0F7B8A', '#C8313F'];

function couleurPastille(nom: string): string {
  const somme = [...nom].reduce((total, lettre) => total + lettre.charCodeAt(0), 0);

  return PASTILLES[somme % PASTILLES.length] as string;
}

function initiales(nom: string): string {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Secrétariat — écran `isAdminUsers` de la maquette.
 *
 * CE QUE CET ÉCRAN PILOTE EXISTAIT DÉJÀ SANS LUI. La RG05 délègue quatre
 * portées, le modèle `Permission` les date et les révoque depuis le premier
 * jour — mais seul le seeder savait les poser. Un administrateur n'avait aucun
 * moyen de voir qui accédait à quoi, ni de le changer.
 *
 * UNE PORTÉE COCHÉE OUVRE UN ÉCRAN, ET L'ÉCRAN LE DIT. Chaque bascule porte sa
 * conséquence en clair — « lire les demandes de parents et les faire
 * avancer » — plutôt que le seul mot `contacts`. Qui délègue un accès doit
 * savoir ce qu'il ouvre ; un intitulé technique laisse deviner.
 *
 * LES PORTÉES SONT MODIFIABLES, DONC `PermissionToggle` — la branche
 * `permsEditable` de la maquette, pas `permsLocked`. C'est précisément le
 * geste que cet écran demande à l'administrateur, et la bascule du bundle
 * existait pour cela depuis le début.
 */
export function SecretariatAdmin() {
  useTitrePage('Secrétariat');

  return (
    <AvecIdentite
      role={['superadmin']}
      rendu={(identite) => (
        <CoquilleEspace
          identite={identite}
          titre="Secrétariat"
          sousTitre="Comptes rattachés aux établissements et portées déléguées"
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
  const [filtre, setFiltre] = useState<Filtre>('tous');
  const [recherche, setRecherche] = useState('');

  const cle = ['admin', 'secretariat'];

  const comptes = useQuery({ queryKey: cle, queryFn: chargerSecretariat });

  const etablissements = useQuery({
    queryKey: ['admin', 'etablissements'],
    queryFn: () => chargerEtablissementsAdmin({}),
  });

  const echec = (erreur: unknown) =>
    setMessage({
      tone: 'error',
      texte:
        erreur instanceof ApiError ? erreur.message : 'L’action a échoué. Réessayez dans un instant.',
    });

  /**
   * Chaque écriture de portée rend la liste entière : on la pose dans le cache
   * plutôt que de la redemander. Cocher une portée ne doit pas faire clignoter
   * les six autres lignes.
   */
  const ecriture = useMutation({
    mutationFn: (operation: () => Promise<CompteSecretariat[]>) => operation(),
    onSuccess: (liste) => {
      queryClient.setQueryData(cle, liste);
      setMessage(null);
    },
    onError: echec,
  });

  const rafraichir = () => void queryClient.invalidateQueries({ queryKey: cle });

  /**
   * LE FILTRE ET LA RECHERCHE SONT CÔTÉ ÉCRAN, PAS CÔTÉ SERVEUR. Les comptes
   * de secrétariat se comptent en dizaines, pas en milliers : une route
   * paginée et filtrée ajouterait un aller-retour par frappe pour une liste
   * déjà entièrement chargée.
   */
  const visibles = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    return (comptes.data ?? []).filter((compte) => {
      if (filtre !== 'tous' && compte.statut !== filtre) return false;
      if (!terme) return true;

      return (
        compte.name.toLowerCase().includes(terme) ||
        compte.email.toLowerCase().includes(terme) ||
        (compte.etablissementRattache?.nom.toLowerCase().includes(terme) ?? false)
      );
    });
  }, [comptes.data, filtre, recherche]);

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
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ ...texteDoux, fontSize: 13.5, maxWidth: 620 }}>
          Gérez les comptes du <strong style={{ color: '#1A1A1A' }}>secrétariat</strong> et leurs
          permissions déléguées (fiches, demandes de contact, modération des avis, relecture du
          blog). Les établissements et les commerciaux se gèrent sur leurs pages dédiées.
        </div>

        {/*
          LA LISTE DES ÉTABLISSEMENTS N'EST CHARGÉE QUE POUR CE FORMULAIRE, et
          sans filtre de statut : un secrétariat se rattache aussi bien à une
          fiche encore en attente qu'à une fiche publiée.
        */}
        <CreationCompte
          role="secretariat"
          etablissements={(etablissements.data ?? []).map((e) => ({ id: e.id, nom: e.nom }))}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {FILTRES.map((chip) => {
            const actif = filtre === chip.cle;
            const nombre =
              chip.cle === 'tous'
                ? (comptes.data?.length ?? 0)
                : (comptes.data ?? []).filter((c) => c.statut === chip.cle).length;

            return (
              <button
                key={chip.cle}
                type="button"
                aria-pressed={actif}
                onClick={() => setFiltre(chip.cle)}
                style={{
                  cursor: 'pointer',
                  font: "600 12.5px/1 'Inter', sans-serif",
                  padding: '7px 13px',
                  borderRadius: 20,
                  border: `1px solid ${actif ? '#1D3557' : '#EAE6DE'}`,
                  background: actif ? '#1D3557' : '#fff',
                  color: actif ? '#fff' : '#5A6472',
                  whiteSpace: 'nowrap',
                }}
              >
                {chip.libelle} ({nombre})
              </button>
            );
          })}
        </div>

        <label
          style={{
            marginLeft: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: '#fff',
            border: '1px solid #EAE6DE',
            borderRadius: 10,
            padding: '8px 12px',
            minWidth: 220,
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#9AA3AF"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            value={recherche}
            onChange={(evenement) => setRecherche(evenement.target.value)}
            placeholder="Rechercher un compte…"
            aria-label="Rechercher un compte"
            style={{
              border: 'none',
              background: 'transparent',
              fontSize: 13,
              width: '100%',
              color: '#1A1A1A',
              outline: 'none',
              fontFamily: 'inherit',
            }}
          />
        </label>
      </div>

      {comptes.isPending && <p style={texteDoux}>Chargement…</p>}

      {comptes.data && visibles.length === 0 && (
        <div
          style={{
            background: '#fff',
            border: '1px solid #EAE6DE',
            borderRadius: 14,
            padding: 44,
            textAlign: 'center',
            color: '#9AA3AF',
            fontSize: 14,
          }}
        >
          {comptes.data.length === 0
            ? 'Aucun compte de secrétariat. Les comptes sont créés à la demande d’un établissement, puis rattachés à sa fiche.'
            : 'Aucun compte ne correspond à ces filtres.'}
        </div>
      )}

      {visibles.map((compte) => (
        <LigneCompte
          key={compte.id}
          compte={compte}
          etablissements={(etablissements.data ?? []).map((e) => ({ id: e.id, nom: e.nom }))}
          enCours={ecriture.isPending}
          onAction={(operation) => ecriture.mutate(operation)}
          onFait={(texte) => {
            setMessage({ tone: 'success', texte });
            rafraichir();
          }}
          onEchec={echec}
        />
      ))}

      {visibles.length > 0 && (
        <p style={{ ...texteDoux, fontSize: 12.5 }}>
          Une portée retirée est <strong>révoquée et datée</strong>, jamais effacée : le journal
          garde qui l’a accordée, quand, et quand elle a été reprise (RG15). Suspendre un compte
          coupe ses sessions <strong>immédiatement</strong> (RG25).
        </p>
      )}
    </div>
  );
}

function LigneCompte({
  compte,
  etablissements,
  enCours,
  onAction,
  onFait,
  onEchec,
}: {
  compte: CompteSecretariat;
  etablissements: { id: string; nom: string }[];
  enCours: boolean;
  onAction: (operation: () => Promise<CompteSecretariat[]>) => void;
  onFait: (texte: string) => void;
  onEchec: (erreur: unknown) => void;
}) {
  const [edition, setEdition] = useState(false);
  const [motDePasse, setMotDePasse] = useState<string | null>(null);
  const suspendu = compte.statut === 'suspendu';

  const reinitialisation = useMutation({
    mutationFn: () => reinitialiserMotDePasse(compte.id),
    onSuccess: (resultat) => setMotDePasse(resultat.mot_de_passe),
    onError: onEchec,
  });

  const suppression = useMutation({
    mutationFn: () => supprimerCompte(compte.id),
    onSuccess: () => onFait(`Le compte de ${compte.name} est supprimé.`),
    onError: onEchec,
  });

  const occupe = enCours || reinitialisation.isPending || suppression.isPending;

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #EAE6DE',
        borderLeft: suspendu ? '4px solid #C42B38' : '1px solid #EAE6DE',
        borderRadius: 14,
        padding: '18px 20px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 13, flexWrap: 'wrap' }}>
        <span
          aria-hidden
          style={{
            width: 42,
            height: 42,
            borderRadius: '50%',
            background: couleurPastille(compte.name),
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            font: "700 15px/1 'Inter', sans-serif",
            flex: 'none',
          }}
        >
          {initiales(compte.name)}
        </span>

        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ font: "700 15px/1.3 'Inter', sans-serif" }}>{compte.name}</div>
          <div style={{ fontSize: 12.5, color: '#9AA3AF' }}>{compte.email}</div>
        </div>

        <Badge tone="navy">Secrétariat</Badge>

        {/*
          LE RATTACHEMENT EST LA PREMIÈRE CHOSE À VÉRIFIER. Les portées disent
          QUE CE QU'ON PEUT FAIRE ; c'est le rattachement qui dit SUR QUELLE
          FICHE. Un compte sans rattachement n'accède à rien — le signaler
          vaut mieux que de l'afficher comme les autres.
        */}
        <div style={{ minWidth: 130 }}>
          <div
            style={{
              fontSize: 11,
              color: '#9AA3AF',
              textTransform: 'uppercase',
              letterSpacing: '.04em',
            }}
          >
            Rattachement
          </div>
          <div
            style={{
              font: "600 12.5px/1.3 'Inter', sans-serif",
              color: compte.etablissementRattache ? '#3A424E' : '#B57708',
            }}
          >
            {compte.etablissementRattache?.nom ?? 'Aucun — n’accède à rien'}
          </div>
        </div>

        {suspendu ? <Badge tone="red">Suspendu</Badge> : <Badge tone="green">Actif</Badge>}

        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {/*
            `Button` DU BUNDLE N'ACCEPTE PAS DE `title` — l'infobulle passe
            donc par un conteneur. Le libellé « MDP » seul n'explique pas ce
            qu'il déclenche : on réinitialise un mot de passe et on coupe des
            sessions.
          */}
          <span title="Réinitialiser le mot de passe — les sessions en cours tombent (RG25)">
            <Button
              variant="ghost"
              size="sm"
              disabled={occupe}
              onClick={() => {
                if (!window.confirm(`Réinitialiser le mot de passe de ${compte.name} ?`)) return;
                reinitialisation.mutate();
              }}
            >
              MDP
            </Button>
          </span>

          <Button variant="outline" size="sm" onClick={() => setEdition((ouvert) => !ouvert)}>
            {edition ? 'Fermer' : 'Modifier'}
          </Button>

          <Button
            variant={suspendu ? 'success' : 'ghost'}
            size="sm"
            disabled={occupe}
            onClick={() => onAction(() => basculerStatutCompte(compte.id, !suspendu))}
          >
            {suspendu ? 'Réactiver' : 'Suspendre'}
          </Button>

          <button
            type="button"
            title="Supprimer ce compte"
            aria-label={`Supprimer le compte de ${compte.name}`}
            disabled={occupe}
            onClick={() => {
              if (!window.confirm(`Supprimer le compte de ${compte.name} ?`)) return;
              suppression.mutate();
            }}
            style={{
              border: 'none',
              background: 'transparent',
              color: '#C8313F',
              display: 'flex',
              alignItems: 'center',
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
      </div>

      {/*
        LE MOT DE PASSE N'EXISTE NULLE PART AILLEURS. Il est tiré au sort par
        le serveur, jamais stocké en clair, et absent du journal : recharger
        l'écran ne le retrouvera pas. D'où le bandeau, et son bouton de sortie
        explicite.
      */}
      {motDePasse && (
        <div
          style={{
            marginTop: 14,
            padding: '14px 16px',
            background: '#F2FAF5',
            border: '1px solid #2E9E5B',
            borderRadius: 12,
          }}
        >
          <div style={{ font: "700 13.5px/1.4 'Inter', sans-serif", color: '#1F7A45' }}>
            Nouveau mot de passe de {compte.name} — affiché une seule fois
          </div>
          <div
            style={{
              marginTop: 10,
              padding: '12px 14px',
              background: '#fff',
              border: '1px solid #CBE5D5',
              borderRadius: 10,
              font: "700 17px/1.4 'Menlo', 'Consolas', monospace",
              letterSpacing: '.5px',
              wordBreak: 'break-all',
              userSelect: 'all',
            }}
          >
            {motDePasse}
          </div>
          <p style={{ ...texteDoux, fontSize: 12.5, margin: '10px 0 0' }}>
            Ses sessions en cours sont closes. Transmettez-le de la main à la main.
          </p>
          <div style={{ marginTop: 12 }}>
            <Button variant="outline" size="sm" onClick={() => setMotDePasse(null)}>
              J’ai noté le mot de passe
            </Button>
          </div>
        </div>
      )}

      {edition && (
        <Edition
          compte={compte}
          etablissements={etablissements}
          onFait={(texte) => {
            setEdition(false);
            onFait(texte);
          }}
          onEchec={onEchec}
        />
      )}

      <div style={{ borderTop: '1px solid #F1ECE3', paddingTop: 14, marginTop: 15 }}>
        <div
          style={{
            font: "700 11.5px/1.3 'Inter', sans-serif",
            letterSpacing: '.05em',
            textTransform: 'uppercase',
            color: '#9AA3AF',
            marginBottom: 12,
          }}
        >
          Permissions du rôle
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 12,
          }}
        >
          {PORTEES.map((portee) => {
            const accordee = compte.portees.includes(portee);
            const detail = compte.accordees.find((a) => a.portee === portee);

            return (
              <div
                key={portee}
                style={{
                  border: '1px solid #EAE6DE',
                  borderRadius: 11,
                  padding: '13px 15px',
                  background: accordee ? '#FBFAF7' : '#fff',
                }}
              >
                <PermissionToggle
                  label={LIBELLE_PORTEE[portee]}
                  description={EFFET_PORTEE[portee]}
                  checked={accordee}
                  disabled={enCours}
                  onChange={() => onAction(() => basculerPortee(compte.id, portee, !accordee))}
                />

                {accordee && detail && (
                  <div style={{ fontSize: 11, color: '#9AA3AF', marginTop: 8 }}>
                    Accordée par {detail.accordeur.name} le {formaterDate(detail.accordee_le)}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ fontSize: 11.5, color: '#9AA3AF', lineHeight: 1.5, marginTop: 10 }}>
          Compte créé le {formaterDate(compte.cree_le)}. Une portée n’ouvre que son écran, et
          toujours sur la seule fiche rattachée (RG05).
        </div>
      </div>
    </div>
  );
}

/** Le formulaire du bouton « Modifier ». */
function Edition({
  compte,
  etablissements,
  onFait,
  onEchec,
}: {
  compte: CompteSecretariat;
  etablissements: { id: string; nom: string }[];
  onFait: (texte: string) => void;
  onEchec: (erreur: unknown) => void;
}) {
  const [nom, setNom] = useState(compte.name);
  const [email, setEmail] = useState(compte.email);
  const [rattachement, setRattachement] = useState(compte.etablissementRattache?.id ?? '');

  const enregistrement = useMutation({
    mutationFn: () =>
      modifierCompte(compte.id, {
        nom: nom.trim(),
        email: email.trim(),
        etablissement_id: rattachement || null,
      }),
    onSuccess: () => onFait(`${nom.trim()} est à jour.`),
    onError: onEchec,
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

      <label style={{ display: 'block' }}>
        <span
          style={{
            display: 'block',
            font: "600 13px/1.3 'Inter', sans-serif",
            color: '#3A424E',
            marginBottom: 6,
          }}
        >
          Établissement rattaché
        </span>
        <select
          value={rattachement}
          onChange={(evenement) => setRattachement(evenement.target.value)}
          style={{
            width: '100%',
            border: '1px solid #E1E5EA',
            borderRadius: 10,
            fontSize: 14,
            padding: '11px 13px',
            boxSizing: 'border-box',
            fontFamily: 'inherit',
            background: '#fff',
          }}
        >
          <option value="">Aucun — ce compte n’accède à rien</option>
          {etablissements.map((etablissement) => (
            <option key={etablissement.id} value={etablissement.id}>
              {etablissement.nom}
            </option>
          ))}
        </select>
      </label>

      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="submit" size="sm" disabled={enregistrement.isPending}>
          {enregistrement.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </div>

      <p style={{ ...texteDoux, fontSize: 11.5, gridColumn: '1 / -1', margin: 0 }}>
        Changer l’adresse e-mail <strong>ferme les sessions en cours</strong> : c’est l’identifiant
        de connexion. Détacher un compte ne lui retire pas ses portées — elles restent accordées,
        sans fiche sur laquelle s’exercer.
      </p>
    </form>
  );
}

const texteDoux: React.CSSProperties = {
  font: "400 14px/1.6 'Inter', sans-serif",
  color: '#5A6472',
  margin: 0,
};

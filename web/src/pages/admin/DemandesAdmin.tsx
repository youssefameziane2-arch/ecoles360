import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { avancerDemandeDuSite, chargerDemandesDuSite, type DemandeDuSite } from '@/api/admin';
import type { StatutDemande } from '@/api/espace';
import { AvecIdentite, CoquilleEspace } from '@/components/CoquilleEspace';
import { Badge, Button, EmptyState, RequestCard, Toast } from '@/ds/composants';
import { formaterDepuis, formaterNombre } from '@/lib/formats';
import { useTitrePage } from '@/lib/titre';

/** Le composant `RequestCard` indexe ses teintes sur ces libellés exacts. */
const STATUT_DS: Record<StatutDemande, 'Nouveau' | 'En cours' | 'Traité'> = {
  nouvelle: 'Nouveau',
  en_cours: 'En cours',
  traitee: 'Traité',
};

const CANAL_DS: Record<DemandeDuSite['canal'], 'Formulaire' | 'Appel' | 'WhatsApp'> = {
  formulaire: 'Formulaire',
  appel: 'Appel',
  whatsapp: 'WhatsApp',
};

/** Transition suivante dans le pipeline (RG09) — la dernière étape est terminale. */
const SUIVANT: Partial<Record<StatutDemande, { cible: StatutDemande; libelle: string }>> = {
  nouvelle: { cible: 'en_cours', libelle: 'Marquer en cours' },
  en_cours: { cible: 'traitee', libelle: 'Marquer traitée' },
};

const FILTRES = [
  { cle: 'toutes', libelle: 'Toutes' },
  { cle: 'nouvelle', libelle: 'Nouvelles' },
  { cle: 'en_cours', libelle: 'En cours' },
  { cle: 'traitee', libelle: 'Traitées' },
] as const;

type Filtre = (typeof FILTRES)[number]['cle'];

/**
 * Demandes de contact de tout le site — portée `contacts` (RG05, RG09).
 *
 * CET ÉCRAN N'EST PAS DANS LA MAQUETTE, et il n'avait pas à y être : elle
 * décrit un secrétariat rattaché à une école, qui lisait les demandes de sa
 * seule fiche depuis son espace. Le client a corrigé ce modèle le 13 octobre
 * 2026 — le secrétariat est le personnel du site — et la portée `contacts`
 * n'ouvrait alors plus aucun écran. Il reprend donc les conventions des autres
 * écrans du back-office, comme « Paramètres de facturation » avant lui.
 *
 * LE TÉLÉPHONE DU PARENT EST AFFICHÉ ICI, et nulle part sur le site public :
 * c'est la contrepartie du consentement qu'il a donné (loi 09-08), et la
 * raison d'être de la portée qui garde cet écran.
 */
export function DemandesAdmin() {
  useTitrePage('Demandes de contact');

  return (
    <AvecIdentite
      role={['superadmin', 'secretariat']}
      rendu={(identite) => (
        <CoquilleEspace
          identite={identite}
          titre="Demandes de contact"
          sousTitre="Les parents qui ont laissé leurs coordonnées, toutes fiches confondues"
        >
          <Contenu />
        </CoquilleEspace>
      )}
    />
  );
}

function Contenu() {
  const [page, setPage] = useState(1);
  const [filtre, setFiltre] = useState<Filtre>('toutes');
  const [message, setMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const demandes = useQuery({
    queryKey: ['admin', 'demandes', page],
    queryFn: () => chargerDemandesDuSite(page),
  });

  const transition = useMutation({
    mutationFn: ({ id, statut }: { id: string; statut: StatutDemande }) =>
      avancerDemandeDuSite(id, statut),
    onSuccess: () => {
      setMessage(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'demandes'] });
    },
    onError: (erreur: unknown) =>
      setMessage(erreur instanceof ApiError ? erreur.message : 'L’action a échoué.'),
  });

  /**
   * LE FILTRE PORTE SUR LA PAGE CHARGÉE, pas sur le site entier, et l'écran le
   * dit. Filtrer côté serveur demanderait un paramètre que la route n'a pas ;
   * le promettre ici ferait croire à un décompte global sur une seule page.
   */
  const visibles = useMemo(
    () =>
      (demandes.data?.data ?? []).filter(
        (demande) => filtre === 'toutes' || demande.statut === filtre,
      ),
    [demandes.data, filtre],
  );

  if (demandes.isPending) return <p style={texteDoux}>Chargement…</p>;

  if (demandes.isError || !demandes.data) {
    return (
      <p style={{ ...texteDoux, color: '#E63946' }}>Les demandes n’ont pas pu être chargées.</p>
    );
  }

  const meta = demandes.data.meta;

  if (meta.total === 0) {
    return (
      <div style={{ background: '#fff', border: '1px solid #EAE6DE', borderRadius: 16 }}>
        <EmptyState
          icon="inbox"
          title="Aucune demande pour le moment"
          description="Les demandes envoyées depuis les fiches publiques arriveront ici."
        />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {message && (
        <Toast tone="error" title="Refusé" message={message} onClose={() => setMessage(null)} />
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {FILTRES.map((chip) => {
            const actif = filtre === chip.cle;
            const nombre =
              chip.cle === 'toutes'
                ? demandes.data.data.length
                : demandes.data.data.filter((d) => d.statut === chip.cle).length;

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

        <span style={{ flex: 1 }} />

        <p style={{ ...texteDoux, fontSize: 12.5 }}>
          {formaterNombre(meta.total)} demande{meta.total > 1 ? 's' : ''} au total — page{' '}
          {meta.page} sur {meta.total_pages}
        </p>
      </div>

      {visibles.length === 0 && (
        <div
          style={{
            background: '#fff',
            border: '1px solid #EAE6DE',
            borderRadius: 14,
            padding: 36,
            textAlign: 'center',
            color: '#9AA3AF',
            fontSize: 14,
          }}
        >
          Aucune demande de cette page ne correspond à ce filtre.
        </div>
      )}

      {visibles.map((demande) => (
        <div key={demande.id} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          <RequestCard
            name={demande.parent_nom}
            channel={CANAL_DS[demande.canal]}
            message={demande.message ?? 'Sans message'}
            time={formaterDepuis(demande.recue_le)}
            status={STATUT_DS[demande.statut]}
            style={{ borderRadius: '14px 14px 0 0', borderBottom: 'none' }}
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              background: '#FBFAF7',
              border: '1px solid #EAE6DE',
              borderTop: '1px solid #F1ECE3',
              borderRadius: '0 0 14px 14px',
              padding: '12px 15px',
            }}
          >
            {/*
              POUR QUELLE ÉCOLE — la première chose à savoir ici, et la seule
              que l'écran de l'établissement n'avait pas besoin d'afficher.
              Sans elle, on décroche son téléphone sans savoir au nom de qui.
            */}
            <Badge tone="navy">{demande.etablissement.nom}</Badge>

            <a
              href={`tel:${demande.parent_tel.replace(/\s/g, '')}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                background: '#1D3557',
                color: '#fff',
                fontSize: 13,
                fontWeight: 700,
                padding: '9px 13px',
                borderRadius: 9,
                textDecoration: 'none',
              }}
            >
              📞 {demande.parent_tel}
            </a>

            <a
              href={`https://wa.me/${demande.parent_tel.replace(/\D/g, '').replace(/^0/, '212')}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: '#2E9E5B',
                color: '#fff',
                fontSize: 12.5,
                fontWeight: 600,
                padding: '9px 13px',
                borderRadius: 9,
                textDecoration: 'none',
              }}
            >
              WhatsApp
            </a>

            <span style={{ flex: 1 }} />

            {SUIVANT[demande.statut] && (
              <Button
                variant="outline"
                size="sm"
                disabled={transition.isPending}
                onClick={() =>
                  transition.mutate({ id: demande.id, statut: SUIVANT[demande.statut]!.cible })
                }
              >
                {SUIVANT[demande.statut]!.libelle}
              </Button>
            )}
          </div>
        </div>
      ))}

      {meta.total_pages > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 8 }}>
          <Button variant="outline" size="sm" onClick={() => setPage(page - 1)} disabled={page <= 1}>
            Précédent
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(page + 1)}
            disabled={page >= meta.total_pages}
          >
            Suivant
          </Button>
        </div>
      )}

      <p style={{ ...texteDoux, fontSize: 12.5 }}>
        Les coordonnées affichées ici sont des <strong>données personnelles</strong> : elles ne
        sortent jamais du site public, et seuls les comptes portant la permission « Demandes de
        contact » les voient (loi 09-08, RG05).
      </p>
    </div>
  );
}

const texteDoux: React.CSSProperties = {
  font: "400 14px/1.6 'Inter', sans-serif",
  color: '#5A6472',
  margin: 0,
};

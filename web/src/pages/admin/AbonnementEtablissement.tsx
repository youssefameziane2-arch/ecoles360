import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import {
  chargerAbonnements,
  chargerPaiementsVue,
  emettreFacture,
  encaisserFacture,
  facturerVues,
  LIBELLE_FORMULE,
  ouvrirAbonnement,
  ouvrirPaiementVue,
  suspendrePaiementVue,
  type AbonnementAdmin,
  type PaiementVueAdmin,
} from '@/api/admin';
import { Champ } from '@/components/Champs';
import { Badge, Button, Toast } from '@/ds/composants';
import { formaterDate, formaterMad } from '@/lib/formats';

/**
 * Les trois formules qu'on ouvre depuis cet écran.
 *
 * L'ESSAI GRATUIT N'EN FAIT PAS PARTIE : il a son bouton dédié ailleurs, et
 * l'API refuse de l'ouvrir par cette route — il applique la durée du
 * paramétrage, pas un tarif saisi (RG13).
 */
const FORMULES_OUVERTURE = ['mensuel', 'annuel', 'paiement_vue'] as const;

type FormuleOuverture = (typeof FORMULES_OUVERTURE)[number];

/**
 * Abonnement et factures d'un établissement — sous sa ligne, dans la liste.
 *
 * C'EST ICI QUE LE TARIF SE SAISIT, et nulle part ailleurs. Le schéma le dit :
 * « le tarif est propre à chaque client et n'est jamais public ». Il n'existe
 * donc aucune grille à choisir — seulement le montant négocié pour ce
 * contrat-là.
 *
 * LA CHAÎNE EST VOLONTAIREMENT EN TROIS GESTES — ouvrir, facturer, encaisser —
 * parce que ce sont trois faits distincts : un accord, une pièce comptable, et
 * un règlement reçu. Les fondre en un seul bouton ferait écrire dans les
 * comptes un encaissement qui n'a pas eu lieu.
 */
export function AbonnementEtablissement({
  etablissementId,
  nom,
  onFerme,
}: {
  etablissementId: string;
  nom: string;
  onFerme: () => void;
}) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; texte: string } | null>(null);
  const [formule, setFormule] = useState<FormuleOuverture>('annuel');
  const [tarif, setTarif] = useState('');
  const [prixVue, setPrixVue] = useState('');
  const [plafond, setPlafond] = useState('');

  const abonnements = useQuery({
    queryKey: ['admin', 'abonnements', etablissementId],
    queryFn: () => chargerAbonnements(etablissementId),
  });

  const paiementsVue = useQuery({
    queryKey: ['admin', 'paiements-vue', etablissementId],
    queryFn: () => chargerPaiementsVue(etablissementId),
  });

  const rafraichir = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'abonnements', etablissementId] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'paiements-vue', etablissementId] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'etablissements'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'factures'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'facturation'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'commerciaux'] });
  };

  const echec = (erreur: unknown, repli: string) =>
    setMessage({ tone: 'error', texte: erreur instanceof ApiError ? erreur.message : repli });

  const ouverture = useMutation({
    mutationFn: () =>
      ouvrirAbonnement(etablissementId, {
        // Ce chemin n'est emprunté que si la formule n'est pas le paiement à
        // la vue, qui a sa propre route : le repli garde le typage honnête.
        formule: choisie === 'paiement_vue' ? 'mensuel' : (choisie ?? 'mensuel'),
        tarif_mad: Number(tarif),
      }),
    onSuccess: () => {
      setMessage({
        tone: 'success',
        texte: 'Abonnement ouvert. Émettez sa facture, puis encaissez-la pour pouvoir publier.',
      });
      setTarif('');
      rafraichir();
    },
    onError: (erreur) => echec(erreur, 'L’abonnement n’a pas pu être ouvert.'),
  });

  const emission = useMutation({
    mutationFn: (abonnementId: string) => emettreFacture(abonnementId),
    onSuccess: (facture) => {
      setMessage({
        tone: 'success',
        texte: `Facture ${facture.numero} émise — ${formaterMad(Number(facture.total_ttc))} TTC.`,
      });
      rafraichir();
    },
    onError: (erreur) => echec(erreur, 'La facture n’a pas pu être émise.'),
  });

  const encaissement = useMutation({
    mutationFn: (factureId: string) => encaisserFacture(factureId),
    onSuccess: () => {
      setMessage({
        tone: 'success',
        texte: 'Facture encaissée. L’établissement peut désormais être validé (RG14).',
      });
      rafraichir();
    },
    onError: (erreur) => echec(erreur, 'L’encaissement a échoué.'),
  });

  const ouvertureVues = useMutation({
    mutationFn: () =>
      ouvrirPaiementVue(etablissementId, {
        prix_unitaire_mad: Number(prixVue),
        plafond_mensuel: Number(plafond),
      }),
    onSuccess: () => {
      setMessage({
        tone: 'success',
        texte:
          'Contrat au paiement à la vue ouvert. Les affichages de la page profil sont comptés dès maintenant (RG12).',
      });
      setPrixVue('');
      setPlafond('');
      rafraichir();
    },
    onError: (erreur) => echec(erreur, 'Le contrat n’a pas pu être ouvert.'),
  });

  const suspensionVues = useMutation({
    mutationFn: () => suspendrePaiementVue(etablissementId),
    onSuccess: () => {
      setMessage({
        tone: 'success',
        texte: 'Comptage arrêté. Les vues déjà comptées restent dues et leur facture reste à émettre.',
      });
      rafraichir();
    },
    onError: (erreur) => echec(erreur, 'La suspension a échoué.'),
  });

  const factureVues = useMutation({
    mutationFn: (paiementVueId: string) => facturerVues(paiementVueId),
    onSuccess: (facture) => {
      setMessage({
        tone: 'success',
        texte: `Facture ${facture.numero} émise — ${formaterMad(Number(facture.total_ttc))} TTC.`,
      });
      rafraichir();
    },
    onError: (erreur) => echec(erreur, 'La facture des vues n’a pas pu être émise.'),
  });

  const enCours = abonnements.data?.find((a) => a.statut === 'actif' || a.statut === 'essai');
  const vuesEnCours = paiementsVue.data?.find((p) => p.statut === 'actif');

  const occupe =
    ouverture.isPending ||
    emission.isPending ||
    encaissement.isPending ||
    ouvertureVues.isPending ||
    suspensionVues.isPending ||
    factureVues.isPending;

  /**
   * CE QUI RESTE À OUVRIR, formule par formule.
   *
   * LES DEUX CONTRATS SONT INDÉPENDANTS, et il a fallu s'en apercevoir :
   * interdire le paiement à la vue dès qu'un abonnement court le rendait
   * INATTEIGNABLE. La RG14 exige un abonnement encaissé — ou un essai gratuit
   * — pour publier une fiche ; une fiche non publiée n'a aucune vue à compter.
   * Un établissement au paiement à la vue a donc forcément un abonnement, et
   * les deux se vendent ensemble (B-62).
   *
   * UN SEUL CONTRAT DE CHAQUE SORTE, EN REVANCHE : deux abonnements actifs ou
   * deux contrats de vues rendraient ambigu ce qu'on facture, et l'API refuse
   * les deux en 409.
   */
  const disponibles = FORMULES_OUVERTURE.filter((f) =>
    f === 'paiement_vue' ? !vuesEnCours : !enCours,
  );

  const choisie = disponibles.includes(formule) ? formule : disponibles[0];

  const saisieComplete =
    choisie === 'paiement_vue' ? Number(prixVue) > 0 && Number(plafond) > 0 : Number(tarif) > 0;

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #EAE6DE',
        borderRadius: 16,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '12px 20px',
          background: '#FBFAF7',
          borderBottom: '1px solid #EAE6DE',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            font: "700 11.5px/1.3 'Inter', sans-serif",
            letterSpacing: '.05em',
            textTransform: 'uppercase',
            color: '#9AA3AF',
          }}
        >
          Abonnement — {nom}
        </span>
        <span style={{ flex: 1 }} />
        <Button type="button" variant="ghost" size="sm" onClick={onFerme}>
          Fermer
        </Button>
      </div>

      <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {message && (
          <Toast
            tone={message.tone}
            title={message.tone === 'success' ? 'Fait' : 'Refusé'}
            message={message.texte}
            onClose={() => setMessage(null)}
          />
        )}

        {abonnements.isPending && <p style={texteDoux}>Chargement…</p>}

        {/*
          LA FORMULE SE CHOISIT AVANT LA SAISIE — c'est l'ordre de la maquette
          `isAdminFactDetail`, et il n'est pas décoratif : le paiement à la vue
          ne demande pas un tarif mais un prix unitaire ET un plafond, et un
          seul champ « Tarif » laisserait croire qu'ils sont interchangeables.

          SEULES LES FORMULES ENCORE OUVRABLES SONT PROPOSÉES : celle qui court
          déjà disparaît du choix, plutôt que d'offrir un bouton qui ne peut
          qu'échouer en 409.
        */}
        {choisie && (
          <form
            onSubmit={(evenement) => {
              evenement.preventDefault();
              if (!saisieComplete) return;
              if (choisie === 'paiement_vue') ouvertureVues.mutate();
              else ouverture.mutate();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            {disponibles.length > 1 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {disponibles.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormule(f)}
                    style={{
                      flex: '1 1 140px',
                      font: "600 13px/1 'Inter', sans-serif",
                      color: choisie === f ? '#fff' : '#5A6472',
                      background: choisie === f ? '#1D3557' : '#fff',
                      border: `1px solid ${choisie === f ? '#1D3557' : '#EAE6DE'}`,
                      borderRadius: 10,
                      padding: '11px 14px',
                      cursor: 'pointer',
                    }}
                  >
                    {f === 'paiement_vue' ? 'Paiement à la vue' : LIBELLE_FORMULE[f]}
                  </button>
                ))}
              </div>
            )}

            {choisie === 'paiement_vue' ? (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: 12,
                  }}
                >
                  <Champ
                    label="Prix par vue, hors taxe (MAD)"
                    valeur={prixVue}
                    onChange={setPrixVue}
                  />
                  <Champ
                    label="Plafond mensuel (vues)"
                    valeur={plafond}
                    onChange={setPlafond}
                    aide="Jamais dépassé (RG12)."
                  />
                </div>

                <p style={{ ...texteDoux, fontSize: 12 }}>
                  Facturation selon les <strong>vues réelles de la page profil</strong>, dans la
                  limite du plafond. Le contrat court de mois en mois jusqu’à sa suspension, et
                  l’école est prévenue dès que son plafond est atteint.
                </p>
              </>
            ) : (
              <Champ
                label="Tarif négocié, hors taxe (MAD)"
                valeur={tarif}
                onChange={setTarif}
                aide={
                  choisie === 'annuel'
                    ? 'La remise annuelle du paramétrage s’applique automatiquement (RG11).'
                    : 'Aucune remise sur le mensuel (RG11).'
                }
              />
            )}

            <div>
              <Button type="submit" disabled={occupe || !saisieComplete}>
                {choisie === 'paiement_vue'
                  ? ouvertureVues.isPending
                    ? 'Ouverture…'
                    : 'Ouvrir le paiement à la vue'
                  : ouverture.isPending
                    ? 'Ouverture…'
                    : 'Ouvrir l’abonnement'}
              </Button>
            </div>
          </form>
        )}

        {abonnements.data?.map((abonnement) => (
          <LigneAbonnement
            key={abonnement.id}
            abonnement={abonnement}
            occupe={occupe}
            onFacturer={() => emission.mutate(abonnement.id)}
            onEncaisser={(factureId) => {
              if (!window.confirm('Encaisser cette facture ? L’action est irréversible.')) return;
              encaissement.mutate(factureId);
            }}
          />
        ))}

        {paiementsVue.data?.map((contrat) => (
          <LignePaiementVue
            key={contrat.id}
            contrat={contrat}
            occupe={occupe}
            onFacturer={() => factureVues.mutate(contrat.id)}
            onSuspendre={() => {
              if (
                !window.confirm(
                  'Arrêter le comptage ? Les vues déjà comptées restent dues et leur facture reste à émettre.',
                )
              ) {
                return;
              }
              suspensionVues.mutate();
            }}
            onEncaisser={(factureId) => {
              if (!window.confirm('Encaisser cette facture ? L’action est irréversible.')) return;
              encaissement.mutate(factureId);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function LigneAbonnement({
  abonnement,
  occupe,
  onFacturer,
  onEncaisser,
}: {
  abonnement: AbonnementAdmin;
  occupe: boolean;
  onFacturer: () => void;
  onEncaisser: (factureId: string) => void;
}) {
  const essai = abonnement.formule === 'essai_gratuit';
  const enCours = abonnement.statut === 'actif' || abonnement.statut === 'essai';

  return (
    <div
      style={{
        border: '1px solid #EAE6DE',
        borderRadius: 12,
        padding: '13px 15px',
        background: enCours ? '#FBFAF7' : '#fff',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Badge tone={enCours ? 'green' : 'grey'}>{LIBELLE_FORMULE[abonnement.formule]}</Badge>

        <span style={{ fontSize: 13, color: '#5A6472' }}>
          du {formaterDate(abonnement.debut)} au {formaterDate(abonnement.echeance)}
        </span>

        {abonnement.tarif_mad && (
          <span style={{ fontSize: 13, fontWeight: 600, color: '#1A1A1A' }}>
            {formaterMad(Number(abonnement.tarif_mad))}
            {abonnement.remise_pct && Number(abonnement.remise_pct) > 0 && (
              <span style={{ fontWeight: 400, color: '#1F7A45' }}>
                {' '}
                − {abonnement.remise_pct} %
              </span>
            )}
          </span>
        )}

        <span style={{ flex: 1 }} />

        {/*
          FACTURER N'EST PROPOSÉ QUE SUR UN ABONNEMENT PAYANT. Un essai gratuit
          n'a pas de tarif : l'API refuse en 409, et montrer le bouton
          reviendrait à proposer une action qui ne peut qu'échouer.
        */}
        {!essai && enCours && (
          <Button variant="outline" size="sm" disabled={occupe} onClick={onFacturer}>
            Émettre une facture
          </Button>
        )}
      </div>

      {/*
        LE RÉCAPITULATIF PRÉCÈDE LE BOUTON, parce qu'« Émettre une facture »
        s'actionnait à l'aveugle : on validait une pièce comptable sans en
        connaître le montant, et on ne le découvrait qu'une fois émise. Les
        chiffres viennent du serveur, du même calcul que l'émission — les
        refaire ici ferait dériver l'aperçu de la facture.
      */}
      {!essai && enCours && abonnement.apercu && (
        <Recapitulatif apercu={abonnement.apercu} formule={abonnement.formule} />
      )}

      {essai && (
        <p style={{ ...texteDoux, fontSize: 12.5, marginTop: 8 }}>
          Un essai gratuit ne se facture pas (RG13) — il débloque la publication sans règlement.
        </p>
      )}

      {abonnement.factures.length > 0 && (
        <div
          style={{
            marginTop: 11,
            paddingTop: 10,
            borderTop: '1px solid #F1EEE8',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
          }}
        >
          {abonnement.factures.map((facture) => {
            const payee = facture.statut_paiement === 'payee';

            return (
              <div
                key={facture.id}
                style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
              >
                <span
                  style={{
                    font: "600 13px/1 'Inter', sans-serif",
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {facture.numero}
                </span>
                <span style={{ fontSize: 13, color: '#5A6472' }}>
                  {formaterMad(Number(facture.total_ttc))} TTC
                </span>
                {payee ? (
                  <Badge tone="green">Encaissée</Badge>
                ) : (
                  <Badge tone="amber">En attente</Badge>
                )}
                <span style={{ flex: 1 }} />
                {!payee && (
                  <Button
                    variant="success"
                    size="sm"
                    disabled={occupe}
                    onClick={() => onEncaisser(facture.id)}
                  >
                    Encaisser
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Un contrat au paiement à la vue, mois par mois — RG12.
 *
 * LA PÉRIODE EN COURS SE DISTINGUE DES PRÉCÉDENTES, parce que son compteur
 * bouge encore : facturer tout de suite perdrait les vues du reste du mois,
 * et l'écran doit donc le dire plutôt que de proposer le même bouton partout.
 *
 * LE COMPTEUR ET LES VUES FACTURABLES SONT DEUX NOMBRES DIFFÉRENTS dès que le
 * plafond est atteint. Ne montrer que le premier laisserait attendre une
 * facture plus grosse que celle qui sera émise ; ne montrer que le second
 * cacherait l'intérêt qu'a l'école à relever son plafond.
 */
function LignePaiementVue({
  contrat,
  occupe,
  onFacturer,
  onSuspendre,
  onEncaisser,
}: {
  contrat: PaiementVueAdmin;
  occupe: boolean;
  onFacturer: () => void;
  onSuspendre: () => void;
  onEncaisser: (factureId: string) => void;
}) {
  const actif = contrat.statut === 'actif';
  const plafondAtteint = contrat.compteur_mois_courant >= contrat.plafond_mensuel;
  const dejaFacturee = contrat.factures.length > 0;

  return (
    <div
      style={{
        border: '1px solid #EAE6DE',
        borderRadius: 12,
        padding: '13px 15px',
        background: actif ? '#FBFAF7' : '#fff',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Badge tone={actif ? 'green' : 'grey'}>Paiement à la vue</Badge>

        <span style={{ fontSize: 13, color: '#5A6472' }}>
          {contrat.periode}
          {contrat.periode_courante && ' · mois en cours'}
        </span>

        <span style={{ fontSize: 13, fontWeight: 600, color: '#1A1A1A' }}>
          {formaterMad(Number(contrat.prix_unitaire_mad))} / vue
        </span>

        <span style={{ flex: 1 }} />

        {actif && (
          <Button variant="ghost" size="sm" disabled={occupe} onClick={onSuspendre}>
            Arrêter le comptage
          </Button>
        )}

        {!dejaFacturee && contrat.vues_facturables > 0 && (
          <Button variant="outline" size="sm" disabled={occupe} onClick={onFacturer}>
            Émettre une facture
          </Button>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: 10,
          marginTop: 12,
          paddingTop: 11,
          borderTop: '1px solid #F1ECE3',
        }}
      >
        <Chiffre
          label="Vues comptées"
          valeur={`${contrat.compteur_mois_courant} / ${contrat.plafond_mensuel}`}
          couleur={plafondAtteint ? '#B57708' : undefined}
        />
        <Chiffre label="Vues facturables" valeur={String(contrat.vues_facturables)} />
        <Chiffre label="Total HT" valeur={formaterMad(Number(contrat.apercu.montant_ht))} />
        <Chiffre
          label={`TVA ${contrat.apercu.tva_pct} %`}
          valeur={formaterMad(Number(contrat.apercu.tva))}
        />
        <Chiffre
          label="Total TTC"
          valeur={formaterMad(Number(contrat.apercu.total_ttc))}
          couleur="#1D3557"
        />
      </div>

      {plafondAtteint && actif && (
        <p style={{ ...texteDoux, fontSize: 12.5, marginTop: 10, color: '#B57708' }}>
          Plafond atteint : la fiche reste en ligne, mais les vues suivantes ne sont plus comptées
          ce mois-ci (RG12). L’école et l’administration ont été prévenues.
        </p>
      )}

      {contrat.periode_courante && !dejaFacturee && (
        <p style={{ ...texteDoux, fontSize: 12.5, marginTop: 10 }}>
          Le mois n’est pas clos : facturer maintenant laisserait les vues suivantes hors facture.
        </p>
      )}

      {contrat.factures.length > 0 && (
        <div
          style={{
            marginTop: 11,
            paddingTop: 10,
            borderTop: '1px solid #F1EEE8',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
          }}
        >
          {contrat.factures.map((facture) => {
            const payee = facture.statut_paiement === 'payee';

            return (
              <div
                key={facture.id}
                style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
              >
                <span
                  style={{
                    font: "600 13px/1 'Inter', sans-serif",
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {facture.numero}
                </span>
                <span style={{ fontSize: 13, color: '#5A6472' }}>
                  {formaterMad(Number(facture.total_ttc))} TTC
                </span>
                {payee ? (
                  <Badge tone="green">Encaissée</Badge>
                ) : (
                  <Badge tone="amber">En attente</Badge>
                )}
                <span style={{ flex: 1 }} />
                {!payee && (
                  <Button
                    variant="success"
                    size="sm"
                    disabled={occupe}
                    onClick={() => onEncaisser(facture.id)}
                  >
                    Encaisser
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Chiffre({
  label,
  valeur,
  couleur,
}: {
  label: string;
  valeur: string;
  couleur?: string;
}) {
  return (
    <div>
      <div
        style={{
          font: "600 11px/1.3 'Inter', sans-serif",
          letterSpacing: '.04em',
          textTransform: 'uppercase',
          color: '#9AA3AF',
        }}
      >
        {label}
      </div>
      <div
        style={{
          font: "700 15px/1.3 'Inter', sans-serif",
          color: couleur ?? '#1A1A1A',
          fontVariantNumeric: 'tabular-nums',
          marginTop: 2,
        }}
      >
        {valeur}
      </div>
    </div>
  );
}

/**
 * « Récapitulatif » de la maquette `isAdminFactDetail` — objet, base HT,
 * remise, total HT, TVA, total TTC.
 *
 * LA REMISE N'APPARAÎT QUE SI ELLE EXISTE, comme dans la maquette : une ligne
 * « − 0 % » sur un abonnement mensuel ferait chercher une remise qu'aucune
 * règle n'accorde (RG11).
 */
function Recapitulatif({
  apercu,
  formule,
}: {
  apercu: NonNullable<AbonnementAdmin['apercu']>;
  formule: AbonnementAdmin['formule'];
}) {
  const remise = apercu.remise_pct > 0;

  return (
    <dl
      style={{
        margin: '12px 0 0',
        paddingTop: 11,
        borderTop: '1px solid #F1ECE3',
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
      }}
    >
      <Ligne libelle="Objet">Abonnement {LIBELLE_FORMULE[formule].toLowerCase()}</Ligne>
      <Ligne libelle="Base HT">{formaterMad(Number(apercu.base_ht))}</Ligne>
      {remise && (
        <Ligne libelle={`Remise annuelle − ${apercu.remise_pct} %`} tone="#1F7A45">
          − {formaterMad(Number(apercu.remise_mad))}
        </Ligne>
      )}
      <Ligne libelle="Total HT">{formaterMad(Number(apercu.montant_ht))}</Ligne>
      <Ligne libelle={`TVA ${apercu.tva_pct} %`}>{formaterMad(Number(apercu.tva))}</Ligne>
      <Ligne libelle="Total TTC" total>
        {formaterMad(Number(apercu.total_ttc))}
      </Ligne>
    </dl>
  );
}

function Ligne({
  libelle,
  tone,
  total,
  children,
}: {
  libelle: string;
  tone?: string;
  total?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 12,
        fontSize: total ? 15 : 13,
        ...(total ? { borderTop: '1px solid #EAE6DE', paddingTop: 9, marginTop: 2 } : {}),
      }}
    >
      <dt style={{ color: tone ?? (total ? '#1D3557' : '#5A6472'), fontWeight: total ? 700 : 400 }}>
        {libelle}
      </dt>
      <dd
        style={{
          margin: 0,
          textAlign: 'right',
          fontWeight: total ? 800 : 600,
          color: tone ?? (total ? '#1D3557' : '#1A1A1A'),
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {children}
      </dd>
    </div>
  );
}

const texteDoux: React.CSSProperties = {
  font: "400 14px/1.6 'Inter', sans-serif",
  color: '#5A6472',
  margin: 0,
};

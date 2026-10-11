import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { chargerVilles, LIBELLE_TYPE, type TypeEtablissement } from '@/api/etablissements';
import {
  commencerInscription,
  deposerInscription,
  FORMULES,
  type DemandeInscription,
  type Formule,
} from '@/api/inscriptions';
import { ApiError } from '@/api/client';
import { Button, Checkbox, Icon, Input, Select, Textarea } from '@/ds/composants';

/**
 * Formulaire public d'inscription — maquette `isInscription`, en deux étapes.
 *
 * CE QUI A CHANGÉ, ET POURQUOI C'EST LE CŒUR DU DISPOSITIF. La première étape
 * ne demandait rien d'utile à un rappel — le nom de l'établissement — et rien
 * n'était enregistré avant la fin. Un directeur qui laissait son nom et son
 * numéro puis fermait l'onglet ne laissait AUCUNE TRACE. Il avait pourtant
 * fait la moitié du chemin, et c'est exactement celui qu'un appel rattrape.
 *
 * Désormais la première étape envoie le nom et le téléphone au serveur, qui
 * crée un prospect INCOMPLET. Il apparaît aussitôt dans l'écran du commercial
 * comme une inscription à rappeler. La seconde étape COMPLÈTE cette même
 * ligne — grâce au jeton rendu par la première —, elle n'en crée pas une
 * seconde.
 *
 * LE CONSENTEMENT EST À LA PREMIÈRE ÉTAPE, ÉCART ASSUMÉ avec la maquette qui
 * le place sous le second écran. À partir du moment où ce numéro part au
 * serveur, il est collecté, et la RG09 exige un consentement explicite au
 * moment de la collecte. Le demander après coup reviendrait à conserver une
 * donnée personnelle le temps de savoir si on en avait le droit.
 *
 * LA VALIDATION DU SERVEUR FAIT FOI. Les contrôles ici n'évitent qu'un
 * aller-retour : le motif du téléphone est celui du DTO, à la lettre.
 */
export function FormulaireInscription() {
  const [etape, setEtape] = useState(0);
  const [champs, setChamps] = useState({
    contact_nom: '',
    telephone: '',
    etablissement_nom: '',
    type_vise: '',
    ville: '',
    quartier: '',
    contact_fonction: '',
    email: '',
    formule_visee: '',
    message: '',
  });
  const [consentement, setConsentement] = useState(false);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});

  /**
   * Le jeton rendu par la première étape.
   *
   * NUL SI LE SERVEUR N'A PAS RÉPONDU. L'étape suivante s'ouvre quand même —
   * on ne bloque pas quelqu'un qui remplit un formulaire parce qu'une
   * statistique commerciale n'a pas pu s'écrire. Sans jeton, l'envoi final
   * crée simplement un prospect neuf, comme avant.
   */
  const [jeton, setJeton] = useState<string | null>(null);

  const villes = useQuery({ queryKey: ['villes'], queryFn: chargerVilles });

  const debut = useMutation({
    mutationFn: commencerInscription,
    onSuccess: (accuse) => setJeton(accuse.jeton_reprise),
  });

  const envoi = useMutation({
    mutationFn: (demande: DemandeInscription) => deposerInscription(demande),
  });

  const poser = (nom: keyof typeof champs) => (valeur: string) => {
    setChamps((precedents) => ({ ...precedents, [nom]: valeur }));
    setErreurs(({ [nom]: _ignore, ...reste }) => reste);
  };

  // Le motif du DTO serveur, à la lettre : 06/07 mobile, 05 fixe, avec ou sans
  // +212, espaces et tirets tolérés.
  const telephoneValide = (valeur: string) =>
    /^(?:\+212[\s-]?|0)([5-7])[\s-]?(\d[\s-]?){8}$/.test(valeur.trim());

  async function continuer() {
    const trouvees: Record<string, string> = {};

    if (!champs.contact_nom.trim()) trouvees.contact_nom = 'Votre nom est obligatoire.';
    if (!champs.telephone.trim()) {
      trouvees.telephone = 'Votre téléphone est obligatoire.';
    } else if (!telephoneValide(champs.telephone)) {
      trouvees.telephone = 'Le numéro de téléphone marocain est invalide.';
    }
    if (!consentement) {
      trouvees.consentement = 'Votre accord est nécessaire pour que nous vous rappelions.';
    }

    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    /**
     * ON PASSE À LA SUITE QUOI QU'IL ARRIVE. L'enregistrement de cette étape
     * sert le commercial, pas le visiteur : le bloquer sur un 429 ou une
     * coupure réseau lui ferait abandonner une inscription qu'il peut encore
     * terminer. `catch` vide, donc, et non par négligence.
     */
    try {
      await debut.mutateAsync({
        contact_nom: champs.contact_nom.trim(),
        telephone: champs.telephone.trim(),
        consentement: true,
      });
    } catch {
      // Journalisé par le serveur ; le visiteur n'a rien à en savoir.
    }

    setEtape(1);
  }

  function envoyer() {
    const trouvees: Record<string, string> = {};

    if (!champs.etablissement_nom.trim()) {
      trouvees.etablissement_nom = 'Le nom de votre établissement est obligatoire.';
    }

    setErreurs(trouvees);
    if (Object.keys(trouvees).length > 0) return;

    /**
     * LES CHAMPS VIDES SONT OMIS, pas envoyés vides. Le DTO les déclare
     * facultatifs ; une chaîne vide passerait `@IsOptional()` et atterrirait
     * en base, où un commercial lirait une ville « » plutôt qu'une ville
     * absente.
     */
    envoi.mutate({
      etablissement_nom: champs.etablissement_nom.trim(),
      contact_nom: champs.contact_nom.trim(),
      telephone: champs.telephone.trim(),
      consentement: true,
      ...(jeton ? { jeton_reprise: jeton } : {}),
      ...(champs.ville ? { ville: champs.ville } : {}),
      ...(champs.quartier.trim() ? { quartier: champs.quartier.trim() } : {}),
      ...(champs.type_vise ? { type_vise: champs.type_vise as TypeEtablissement } : {}),
      ...(champs.contact_fonction.trim()
        ? { contact_fonction: champs.contact_fonction.trim() }
        : {}),
      ...(champs.email.trim() ? { email: champs.email.trim() } : {}),
      ...(champs.formule_visee ? { formule_visee: champs.formule_visee as Formule } : {}),
      ...(champs.message.trim() ? { message: champs.message.trim() } : {}),
    });
  }

  function recommencer() {
    envoi.reset();
    debut.reset();
    setChamps({
      contact_nom: '',
      telephone: '',
      etablissement_nom: '',
      type_vise: '',
      ville: '',
      quartier: '',
      contact_fonction: '',
      email: '',
      formule_visee: '',
      message: '',
    });
    setConsentement(false);
    setJeton(null);
    setErreurs({});
    setEtape(0);
  }

  if (envoi.isSuccess) {
    return <Confirmation message={envoi.data.message} onRecommencer={recommencer} />;
  }

  return (
    <section id="formulaire" style={{ maxWidth: 680, margin: '28px auto 0', padding: '0 32px' }}>
      <div style={{ background: '#fff', border: '1px solid #EAE6DE', borderRadius: 18, padding: 28 }}>
        {etape === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Pastille>Étape 1 sur 2</Pastille>

            <p style={{ margin: 0, font: "700 16px/1.45 'Inter', sans-serif", color: '#1A1A1A' }}>
              Laissez-nous votre numéro et votre nom au minimum, et on vous rappelle.
            </p>

            <Input
              label="Votre nom"
              required
              placeholder="Prénom et nom"
              value={champs.contact_nom}
              error={erreurs.contact_nom}
              autoComplete="name"
              onChange={(e) => poser('contact_nom')(e.target.value)}
            />

            <Input
              label="Votre téléphone"
              required
              placeholder="+212 6 00 00 00 00"
              value={champs.telephone}
              error={erreurs.telephone}
              inputMode="tel"
              autoComplete="tel"
              onChange={(e) => poser('telephone')(e.target.value)}
            />

            {/*
              RG09 — LE CONSENTEMENT N'EST PAS PRÉCOCHÉ, et il ne peut pas
              l'être : un consentement pré-donné n'en est pas un. Le serveur
              refuse l'enregistrement sans lui (422).
            */}
            <Checkbox
              checked={consentement}
              onChange={(e) => {
                setConsentement(e.target.checked);
                setErreurs(({ consentement: _ignore, ...reste }) => reste);
              }}
              label={
                <span style={{ fontSize: 13.5, lineHeight: 1.5, color: '#3A424E' }}>
                  J’accepte d’être recontacté(e) par l’équipe écoles360 au sujet du référencement
                  de mon établissement, conformément à la politique de confidentialité.
                </span>
              }
            />
            {erreurs.consentement && <Erreur>{erreurs.consentement}</Erreur>}

            <Button onClick={() => void continuer()} disabled={debut.isPending}>
              {debut.isPending ? 'Un instant…' : 'Continuer l’inscription →'}
            </Button>

            <p style={{ ...texteDoux, textAlign: 'center' }}>
              Vous compléterez les détails de votre établissement à l’étape suivante.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/*
              LE RAPPEL DE CE QUI EST DÉJÀ DONNÉ, avec de quoi le corriger —
              la barre verte de la maquette. Sans elle, on ne sait plus quel
              numéro on a laissé, et « Revenir » ressemble à une perte de ce
              qu'on vient de saisir.
            */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
                background: '#F1F9F4',
                border: '1px solid #CFE8D9',
                borderRadius: 11,
                padding: '11px 14px',
              }}
            >
              <Icon name="check" size={15} color="#1F7A45" />
              <span style={{ font: "600 13.5px/1 'Inter', sans-serif", color: '#1F7A45' }}>
                {champs.contact_nom}
              </span>
              <span style={{ color: '#9AA3AF' }}>·</span>
              <span style={{ font: "400 13.5px/1 'Inter', sans-serif", color: '#3A424E' }}>
                {champs.telephone}
              </span>
              <span style={{ flex: 1 }} />
              <button type="button" onClick={() => setEtape(0)} style={lienDiscret}>
                Modifier
              </button>
            </div>

            <Surtitre>Votre établissement</Surtitre>

            <Input
              label="Nom de l’établissement"
              required
              placeholder="Ex. Lycée Al Massira"
              value={champs.etablissement_nom}
              error={erreurs.etablissement_nom}
              onChange={(e) => poser('etablissement_nom')(e.target.value)}
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
              <Select
                label="Type"
                value={champs.type_vise}
                placeholder="Choisissez un type"
                options={Object.entries(LIBELLE_TYPE).map(([valeur, libelle]) => ({
                  value: valeur,
                  label: libelle,
                }))}
                onChange={(e) => poser('type_vise')(e.target.value)}
              />

              {/*
                LES VILLES VIENNENT DE LA BASE, pas du `CitySelect` du design
                system : sa liste de douze villes est figée dans le composant
                et a déjà divergé du référentiel (CORRECTIFS.md §5).
              */}
              <Select
                label="Ville"
                value={champs.ville}
                placeholder="Choisissez une ville"
                options={(villes.data ?? []).map((ville) => ({
                  value: ville.nom,
                  label: ville.nom,
                }))}
                onChange={(e) => poser('ville')(e.target.value)}
              />
            </div>

            <Input
              label="Quartier / adresse"
              placeholder="Quartier, rue…"
              value={champs.quartier}
              onChange={(e) => poser('quartier')(e.target.value)}
            />

            <Surtitre>Votre contact</Surtitre>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
              <Input
                label="Fonction"
                placeholder="Ex. Directeur, gérante…"
                value={champs.contact_fonction}
                onChange={(e) => poser('contact_fonction')(e.target.value)}
              />

              <Input
                label="Adresse e-mail"
                placeholder="contact@etablissement.ma"
                value={champs.email}
                type="email"
                inputMode="email"
                autoComplete="email"
                onChange={(e) => poser('email')(e.target.value)}
              />
            </div>

            <Surtitre>Formule souhaitée</Surtitre>
            <p style={{ ...texteDoux, marginTop: -8 }}>
              Votre conseiller vous confirmera le tarif adapté à votre établissement.
            </p>

            {/*
              DES PASTILLES, PAS UNE LISTE DÉROULANTE — `insPlanOpts` de la
              maquette. Les cinq formules se lisent d'un coup d'œil ; repliées
              dans un menu, elles obligeraient à ouvrir pour savoir ce qui
              existe, juste après la section qui vient de les présenter.
            */}
            <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
              {FORMULES.map((formule) => {
                const choisie = champs.formule_visee === formule;

                return (
                  <button
                    key={formule}
                    type="button"
                    aria-pressed={choisie}
                    onClick={() => poser('formule_visee')(choisie ? '' : formule)}
                    style={{
                      border: `1.5px solid ${choisie ? '#1D3557' : '#E1E5EA'}`,
                      background: choisie ? '#1D3557' : '#fff',
                      color: choisie ? '#fff' : '#3A424E',
                      fontFamily: 'inherit',
                      fontSize: 13.5,
                      fontWeight: 600,
                      padding: '11px 16px',
                      borderRadius: 20,
                      minHeight: 44,
                      cursor: 'pointer',
                    }}
                  >
                    {formule}
                  </button>
                );
              })}
            </div>

            <Textarea
              label="Message (facultatif)"
              rows={4}
              placeholder="Précisez vos besoins : effectifs, période d’inscription, questions…"
              value={champs.message}
              onChange={(e) => poser('message')(e.target.value)}
            />

            {envoi.isError && <Erreur>{messageDErreur(envoi.error)}</Erreur>}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span style={texteDoux}>Réponse sous 24 h ouvrées.</span>
              <Button onClick={envoyer} disabled={envoi.isPending}>
                {envoi.isPending ? 'Envoi…' : 'Envoyer ma demande'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Le 429 est DIT EN FRANÇAIS, pas rendu comme une panne.
 *
 * Trois demandes par heure : un directeur qui s'y reprend à deux fois après
 * une faute de frappe ne doit pas croire que le site est cassé. Les autres
 * messages viennent du serveur et sont affichables tels quels — le front ne
 * les reformule pas.
 */
function messageDErreur(erreur: unknown): string {
  if (erreur instanceof ApiError) {
    if (erreur.statut === 429) {
      return 'Vous avez déjà envoyé plusieurs demandes. Réessayez dans une heure, ou appelez-nous directement.';
    }
    return erreur.message;
  }

  return 'La demande n’a pas pu être envoyée. Vérifiez votre connexion et réessayez.';
}

function Pastille({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        alignSelf: 'flex-start',
        border: '1px solid #F0CDD0',
        background: '#FDF6F6',
        color: '#C42B38',
        font: "700 11.5px/1 'Inter', sans-serif",
        letterSpacing: '.6px',
        textTransform: 'uppercase',
        padding: '7px 13px',
        borderRadius: 20,
      }}
    >
      {children}
    </span>
  );
}

function Surtitre({ children }: { children: React.ReactNode }) {
  return (
    <p
      style={{
        margin: '8px 0 -4px',
        font: "700 11.5px/1 'Inter', sans-serif",
        letterSpacing: '.7px',
        textTransform: 'uppercase',
        color: '#E63946',
      }}
    >
      {children}
    </p>
  );
}

function Erreur({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" style={{ margin: 0, font: "400 13px/1.5 'Inter', sans-serif", color: '#C42B38' }}>
      {children}
    </p>
  );
}

/** « Demande envoyée ! » — l'état de confirmation de la maquette. */
function Confirmation({ message, onRecommencer }: { message: string; onRecommencer: () => void }) {
  return (
    <section style={{ maxWidth: 680, margin: '28px auto 0', padding: '0 32px' }}>
      <div
        style={{
          background: '#fff',
          border: '1px solid #EAE6DE',
          borderRadius: 18,
          padding: '44px 32px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: '50%',
            background: '#E6F4EC',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 20px',
          }}
        >
          <Icon name="check" size={30} color="#2E9E5B" strokeWidth={2.4} />
        </div>
        <h2 style={{ margin: 0, font: "800 26px/1.2 'Inter', sans-serif" }}>Demande envoyée !</h2>
        <p style={{ ...texteDoux, margin: '12px 0 24px' }}>{message}</p>
        <Button variant="outline" onClick={onRecommencer}>
          Envoyer une autre demande
        </Button>
      </div>
    </section>
  );
}

const texteDoux: React.CSSProperties = {
  font: "400 13px/1.6 'Inter', sans-serif",
  color: '#9AA3AF',
  margin: 0,
};

const lienDiscret: React.CSSProperties = {
  border: 0,
  background: 'none',
  padding: 0,
  fontFamily: 'inherit',
  fontSize: 13,
  fontWeight: 600,
  color: '#5A6472',
  cursor: 'pointer',
  textDecoration: 'underline',
};

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import {
  chargerPageInscription,
  publierPageInscription,
  type BlocsInscription,
} from '@/api/pages';
import { ListeEditable } from '@/components/ListeEditable';
import { Button, Input, Textarea, Toast } from '@/ds/composants';
import { formaterDateHeure } from '@/lib/formats';

type Message = { tone: 'success' | 'error'; texte: string };

/** Les valeurs servies quand la base n'a pas encore le bloc — jamais `undefined`. */
const VIDE: BlocsInscription = {
  accroche: '',
  sous_titre: '',
  avantages: [],
  etapes: [],
  chiffres: [],
  temoignages: [],
  faq: [],
};

/**
 * Onglet « Page d'inscription » — la page qui vend.
 *
 * POURQUOI CET ÉCRAN EXISTE. Les témoignages de directeurs, les chiffres de
 * résultats et la FAQ étaient écrits dans le composant React : invisibles au
 * client, impossibles à corriger sans livraison. Ce sont pourtant les
 * contenus qui vieillissent le plus vite — un directeur qui change
 * d'établissement, un « 85 000 parents » qui cesse d'être vrai. Un argument
 * commercial faux sur la page qui vend coûte plus cher que pas d'argument.
 *
 * ÉDITION DIRECTE, PAS DANS UNE FENÊTRE, contrairement à « À propos ». Cette
 * page porte cinq listes ; les empiler dans une modale obligerait à faire
 * défiler une fenêtre dans une fenêtre. Le brouillon vit à l'écran, et rien
 * ne part tant que « Publier » n'est pas cliqué.
 *
 * UNE LISTE VIDÉE MASQUE SA SECTION sur le site, elle ne laisse pas un titre
 * orphelin. C'est ce qui permet de retirer les témoignages le temps d'en
 * obtenir de nouveaux.
 */
export function PageInscriptionAdmin() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<Message | null>(null);
  const [brouillon, setBrouillon] = useState<BlocsInscription | null>(null);

  const page = useQuery({ queryKey: ['pages', 'inscription'], queryFn: chargerPageInscription });

  const publication = useMutation({
    mutationFn: (blocs: BlocsInscription) =>
      publierPageInscription({
        titre: page.data?.titre ?? 'Inscrire mon établissement',
        blocs,
      }),
    onSuccess: () => {
      setMessage({ tone: 'success', texte: 'La page d’inscription est publiée sur le site.' });
      setBrouillon(null);
      void queryClient.invalidateQueries({ queryKey: ['pages', 'inscription'] });
    },
    onError: (erreur) =>
      setMessage({
        tone: 'error',
        texte: erreur instanceof ApiError ? erreur.message : 'La page n’a pas pu être publiée.',
      }),
  });

  if (page.isPending) return <p style={texteDoux}>Chargement…</p>;

  if (page.isError) {
    return (
      <p style={{ ...texteDoux, color: '#E63946' }}>
        La page d’inscription n’a pas pu être chargée.
      </p>
    );
  }

  // Le brouillon part du contenu publié, complété des blocs qu'une base semée
  // avant leur ajout ne porte pas encore.
  const b: BlocsInscription = brouillon ?? { ...VIDE, ...page.data.blocs };
  const maj = <C extends keyof BlocsInscription>(cle: C, valeur: BlocsInscription[C]) =>
    setBrouillon({ ...b, [cle]: valeur });

  const modifiee = brouillon !== null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {message && (
        <Toast
          tone={message.tone}
          title={message.tone === 'success' ? 'Publié' : 'Refusé'}
          message={message.texte}
          onClose={() => setMessage(null)}
        />
      )}

      <div style={entete}>
        <div>
          <p style={{ margin: 0, font: "700 15px/1.3 'Inter', sans-serif" }}>
            Page « Inscrire mon établissement »
          </p>
          <p style={{ ...texteDoux, marginTop: 4 }}>
            {page.data.modifiee_le
              ? `Publiée le ${formaterDateHeure(page.data.modifiee_le)}`
              : 'Jamais modifiée depuis le semis'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 9 }}>
          {modifiee && (
            <Button variant="ghost" onClick={() => setBrouillon(null)}>
              Annuler
            </Button>
          )}
          <Button
            variant="primary"
            disabled={!modifiee || publication.isPending}
            onClick={() => publication.mutate(b)}
          >
            {publication.isPending ? 'Publication…' : 'Publier'}
          </Button>
        </div>
      </div>

      <Bloc titre="En-tête">
        <Input
          label="Accroche"
          value={b.accroche}
          onChange={(e) => maj('accroche', e.target.value)}
        />
        <Textarea
          label="Sous-titre"
          rows={3}
          value={b.sous_titre}
          onChange={(e) => maj('sous_titre', e.target.value)}
        />
      </Bloc>

      <Bloc titre="Arguments">
        <ListeEditable
          titre="Les quatre cartes sous l’accroche"
          aide="Vide : la rangée disparaît du site."
          libelleAjout="+ Ajouter un argument"
          colonnes={[
            { cle: 'titre', label: 'Titre', requise: true },
            { cle: 'texte', label: 'Texte', requise: true, lignes: 2 },
            {
              cle: 'icone',
              label: 'Icône',
              aide: 'eye, users, bar-chart, check-circle…',
            },
          ]}
          valeurs={b.avantages.map((a) => ({ titre: a.titre, texte: a.texte, icone: a.icone ?? '' }))}
          onChange={(lignes) =>
            maj(
              'avantages',
              lignes.map((l) => ({
                titre: l.titre ?? '',
                texte: l.texte ?? '',
                ...(l.icone?.trim() ? { icone: l.icone.trim() } : {}),
              })),
            )
          }
        />
      </Bloc>

      <Bloc titre="Comment ça marche">
        <ListeEditable
          titre="Les étapes, numérotées dans l’ordre"
          libelleAjout="+ Ajouter une étape"
          colonnes={[
            { cle: 'titre', label: 'Titre', requise: true },
            { cle: 'texte', label: 'Texte', requise: true, lignes: 2 },
          ]}
          valeurs={b.etapes.map((e) => ({ titre: e.titre, texte: e.texte }))}
          onChange={(lignes) =>
            maj(
              'etapes',
              lignes.map((l) => ({ titre: l.titre ?? '', texte: l.texte ?? '' })),
            )
          }
        />
      </Bloc>

      <Bloc titre="Résultats">
        <ListeEditable
          titre="La bande de chiffres"
          aide="Ces chiffres engagent la plateforme — ne publiez que ce que vous pouvez montrer."
          libelleAjout="+ Ajouter un chiffre"
          colonnes={[
            { cle: 'valeur', label: 'Valeur', requise: true, aide: '+38 %' },
            { cle: 'libelle', label: 'Libellé', requise: true },
          ]}
          valeurs={b.chiffres.map((c) => ({ valeur: c.valeur, libelle: c.libelle }))}
          onChange={(lignes) =>
            maj(
              'chiffres',
              lignes.map((l) => ({ valeur: l.valeur ?? '', libelle: l.libelle ?? '' })),
            )
          }
        />
      </Bloc>

      <Bloc titre="Témoignages">
        <ListeEditable
          titre="La parole aux directeurs"
          aide="Les initiales du nom servent d’avatar — aucune photo n’est téléversée."
          libelleAjout="+ Ajouter un témoignage"
          colonnes={[
            { cle: 'nom', label: 'Nom', requise: true, aide: 'Rachid A.' },
            { cle: 'fonction', label: 'Fonction', requise: true, aide: 'Directeur, Lycée…' },
            { cle: 'texte', label: 'Témoignage', requise: true, lignes: 3 },
          ]}
          valeurs={b.temoignages.map((t) => ({ nom: t.nom, fonction: t.fonction, texte: t.texte }))}
          onChange={(lignes) =>
            maj(
              'temoignages',
              lignes.map((l) => ({
                nom: l.nom ?? '',
                fonction: l.fonction ?? '',
                texte: l.texte ?? '',
              })),
            )
          }
        />
      </Bloc>

      <Bloc titre="Questions fréquentes">
        <ListeEditable
          titre="La FAQ destinée aux établissements"
          aide="Distincte de la FAQ du site, qui s’adresse aux parents."
          libelleAjout="+ Ajouter une question"
          colonnes={[
            { cle: 'question', label: 'Question', requise: true },
            { cle: 'reponse', label: 'Réponse', requise: true, lignes: 4 },
          ]}
          valeurs={b.faq.map((f) => ({ question: f.question, reponse: f.reponse }))}
          onChange={(lignes) =>
            maj(
              'faq',
              lignes.map((l) => ({ question: l.question ?? '', reponse: l.reponse ?? '' })),
            )
          }
        />
      </Bloc>
    </div>
  );
}

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section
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
      <h3 style={{ margin: 0, font: "700 14.5px/1.3 'Inter', sans-serif" }}>{titre}</h3>
      {children}
    </section>
  );
}

const entete: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 16,
  flexWrap: 'wrap',
};

const texteDoux: React.CSSProperties = {
  font: "400 13.5px/1.6 'Inter', sans-serif",
  color: '#9AA3AF',
  margin: 0,
};

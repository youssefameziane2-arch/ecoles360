import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import {
  chargerPiedDePage,
  PLATEFORMES,
  publierPiedDePage,
  type BlocsPiedDePage,
  type Plateforme,
} from '@/api/pages';
import { ListeEditable } from '@/components/ListeEditable';
import { Button, Textarea, Toast } from '@/ds/composants';
import { formaterDateHeure } from '@/lib/formats';

type Message = { tone: 'success' | 'error'; texte: string };

const VIDE: BlocsPiedDePage = { signature: '', reseaux: [] };

/**
 * Onglet « Pied de page » — la signature et les réseaux d'écoles360.
 *
 * CE SONT LES LIENS LES PLUS EXPOSÉS DU SITE : ils sont servis sur CHAQUE
 * page publique. D'où la liste fermée de plateformes et l'exigence d'une
 * adresse en http(s), que l'API refuse sinon en 422.
 *
 * À NE PAS CONFONDRE AVEC LES RÉSEAUX D'UN ÉTABLISSEMENT. Ceux-là vivent sur
 * la fiche, sont proposés par l'établissement et passent par la file de
 * validation (RG20). Ceux-ci engagent la plateforme et ne se modifient que
 * d'ici.
 *
 * RIEN N'EST SEMÉ, et c'est voulu : les comptes d'écoles360 n'ont pas été
 * fournis. Tant que la liste est vide, la rangée de pastilles n'apparaît pas
 * sur le site — six pastilles qui ne mènent nulle part valent moins que
 * rien du tout.
 */
export function PiedDePageAdmin() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<Message | null>(null);
  const [brouillon, setBrouillon] = useState<BlocsPiedDePage | null>(null);

  const page = useQuery({ queryKey: ['pages', 'pied-de-page'], queryFn: chargerPiedDePage });

  const publication = useMutation({
    mutationFn: (blocs: BlocsPiedDePage) =>
      publierPiedDePage({ titre: page.data?.titre ?? 'Pied de page', blocs }),
    onSuccess: () => {
      setMessage({ tone: 'success', texte: 'Le pied de page est publié sur le site.' });
      setBrouillon(null);
      void queryClient.invalidateQueries({ queryKey: ['pages', 'pied-de-page'] });
    },
    onError: (erreur) =>
      setMessage({
        tone: 'error',
        texte:
          erreur instanceof ApiError ? erreur.message : 'Le pied de page n’a pas pu être publié.',
      }),
  });

  if (page.isPending) return <p style={texteDoux}>Chargement…</p>;

  if (page.isError) {
    return (
      <p style={{ ...texteDoux, color: '#E63946' }}>Le pied de page n’a pas pu être chargé.</p>
    );
  }

  const b: BlocsPiedDePage = brouillon ?? { ...VIDE, ...page.data.blocs };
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
          <p style={{ margin: 0, font: "700 15px/1.3 'Inter', sans-serif" }}>Pied de page</p>
          <p style={{ ...texteDoux, marginTop: 4 }}>
            {page.data.modifiee_le
              ? `Publié le ${formaterDateHeure(page.data.modifiee_le)}`
              : 'Jamais modifié depuis le semis'}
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

      <section style={carte}>
        <Textarea
          label="Signature, sous le logo"
          rows={3}
          value={b.signature}
          onChange={(e) => setBrouillon({ ...b, signature: e.target.value })}
        />
      </section>

      <section style={carte}>
        <ListeEditable
          titre="Réseaux sociaux d’écoles360"
          aide="Servis sur toutes les pages du site. Vide : aucune pastille n’apparaît."
          libelleAjout="+ Ajouter un réseau"
          colonnes={[
            {
              cle: 'plateforme',
              label: 'Plateforme',
              requise: true,
              aide: 'Choisir une plateforme…',
              options: PLATEFORMES.map((p) => ({ valeur: p.valeur, libelle: p.libelle })),
            },
            {
              cle: 'url',
              label: 'Adresse',
              requise: true,
              aide: 'https://facebook.com/ecoles360',
            },
            { cle: 'libelle', label: 'Infobulle (facultatif)' },
          ]}
          valeurs={b.reseaux.map((r) => ({
            plateforme: r.plateforme,
            url: r.url,
            libelle: r.libelle ?? '',
          }))}
          onChange={(lignes) =>
            setBrouillon({
              ...b,
              reseaux: lignes.map((l) => ({
                plateforme: (l.plateforme ?? 'web') as Plateforme,
                url: l.url ?? '',
                ...(l.libelle?.trim() ? { libelle: l.libelle.trim() } : {}),
              })),
            })
          }
        />

        <p style={{ ...texteDoux, marginTop: 14 }}>
          L’adresse doit commencer par <code>http://</code> ou <code>https://</code> — un lien
          sans protocole deviendrait un lien interne et mènerait à une page d’erreur.
        </p>
      </section>
    </div>
  );
}

const carte: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #EAE6DE',
  borderRadius: 14,
  padding: '20px 22px',
};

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

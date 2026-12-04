import { CommissionStatut, type Prisma } from '../../generated/prisma';

/** Deux décimales — les montants sont des `Decimal(10,2)` en base. */
const arrondi = (valeur: number): number => Math.round(valeur * 100) / 100;

/**
 * Crée la commission d'une facture, s'il y a quelqu'un à payer — RG18.
 *
 * EXTRAITE PARCE QU'IL Y A DÉSORMAIS DEUX ORIGINES DE FACTURE : l'abonnement
 * et le paiement à la vue. La règle est la même pour les deux — le commercial
 * qui a apporté l'affaire touche un pourcentage du HT —, et la laisser en
 * double aurait suffi à ce que l'une des deux dérive le jour où le taux change
 * de source. C'est déjà arrivé une fois sur le calcul des montants, d'où
 * `montantsFacture`.
 *
 * TROIS SOURCES POUR LE TAUX, DANS CET ORDRE : celui passé à l'appel (saisi
 * par l'administrateur à l'émission), puis celui du commercial, puis le
 * paramètre global.
 *
 * LE TAUX PROPRE L'EMPORTE SUR LE GLOBAL, et c'est tout l'intérêt de l'avoir
 * posé par personne : la maquette montre 8 % pour l'un et 10 % pour l'autre.
 * Le paramètre global n'est donc plus un taux mais un DÉFAUT — celui qui
 * s'applique à qui n'a rien négocié. Recopier sa valeur dans chaque compte
 * l'aurait figée, et le changer n'aurait alors plus rien changé pour personne.
 *
 * LE TAUX EST FIGÉ SUR LA COMMISSION une fois créée (`taux_pct`) : renégocier
 * plus tard ne réécrit pas ce qui a déjà été gagné.
 *
 * SANS PROSPECT NI COMMERCIAL, PAS DE COMMISSION : personne à payer. Une
 * école venue d'elle-même n'a coûté aucun travail de prospection.
 */
export async function commissionSurFacture(
  tx: Prisma.TransactionClient,
  {
    etablissementId,
    factureId,
    montantHt,
    tauxAppele,
    tauxGlobal,
  }: {
    etablissementId: bigint;
    factureId: bigint;
    montantHt: number;
    tauxAppele?: number;
    tauxGlobal: () => Promise<number>;
  },
): Promise<void> {
  const prospect = await tx.prospect.findFirst({
    where: { etablissement_id: etablissementId, commercial_id: { not: null } },
    // Le taux du commercial voyage avec lui : il est propre à chaque personne
    // depuis le 12 octobre 2026 (RG18).
    select: { commercial_id: true, commercial: { select: { commission_pct: true } } },
  });

  if (!prospect?.commercial_id) return;

  const propre = prospect.commercial?.commission_pct;
  const taux =
    tauxAppele ?? (propre !== null && propre !== undefined ? Number(propre) : await tauxGlobal());

  if (taux <= 0) return;

  await tx.commission.create({
    data: {
      facture_id: factureId,
      commercial_id: prospect.commercial_id,
      taux_pct: taux,
      montant_mad: arrondi(montantHt * (taux / 100)),
      statut: CommissionStatut.a_valider,
    },
  });
}

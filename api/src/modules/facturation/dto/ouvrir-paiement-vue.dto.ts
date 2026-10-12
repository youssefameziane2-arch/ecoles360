import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, Max, Min } from 'class-validator';

/**
 * `POST /admin/etablissements/:id/paiement-vue` — RG12.
 *
 * LES DEUX CHAMPS SONT OBLIGATOIRES, et le plafond en particulier. La RG12
 * dit « comptage plafonné par mois, jamais dépassé » : sans plafond, il n'y a
 * pas de borne à dépasser, et une école découvrirait sa facture à la fin du
 * mois. Un défaut inventé ici fixerait à sa place ce qu'elle accepte de payer.
 *
 * `Decimal(6,2)` SUR LE PRIX, DONC 9 999,99 MAD AU PLUS. La borne vient de la
 * colonne, pas d'un choix : la dépasser ferait échouer l'écriture avec une
 * erreur de base, bien plus loin et bien moins lisible.
 */
export class OuvrirPaiementVueDto {
  @ApiProperty({ example: 8, description: 'Prix hors taxe d’une vue de la page profil, en MAD.' })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Le prix par vue doit être un montant en dirhams.' },
  )
  @Min(0.01, { message: 'Le prix par vue doit être supérieur à zéro.' })
  @Max(9_999.99, { message: 'Le prix par vue dépasse ce que la base peut stocker.' })
  prix_unitaire_mad!: number;

  @ApiProperty({ example: 500, description: 'Nombre de vues facturables au plus dans le mois.' })
  @IsInt({ message: 'Le plafond doit être un nombre entier de vues.' })
  @Min(1, { message: 'Le plafond doit être d’au moins une vue.' })
  @Max(1_000_000, { message: 'Le plafond dépasse ce que la base peut stocker.' })
  plafond_mensuel!: number;
}

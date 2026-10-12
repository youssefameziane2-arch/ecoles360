import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/**
 * `PATCH /admin/comptes/:id` — « Modifier » des écrans `isAdminUsers` et
 * `isAdminCommerciaux`.
 *
 * NI RÔLE NI STATUT NI MOT DE PASSE. Changer le rôle d'un compte en place
 * ferait d'un secrétariat un commercial en gardant ses portées déléguées et
 * son rattachement : il faut créer l'autre compte, pas muter celui-là. Le
 * statut a son geste (RG25, qui coupe les sessions) et le mot de passe le
 * sien — les confondre ferait suspendre quelqu'un en voulant corriger son nom.
 *
 * TOUS LES CHAMPS SONT FACULTATIFS, et c'est bien un `PATCH` : l'écran envoie
 * ce que l'administrateur a touché. Un champ absent n'est pas un champ vidé.
 *
 * `@ValidateIf` ET NON `@IsOptional` SUR LES CHAMPS EFFAÇABLES. `@IsOptional`
 * court-circuite tous les validateurs du champ, `null` compris — le téléphone
 * et le taux doivent justement pouvoir repasser à `null`, tout en étant
 * validés quand une valeur est fournie. C'est le piège déjà rencontré sur ce
 * projet, et il ne se voit pas au typage.
 */
export class ModifierCompteDto {
  @ApiPropertyOptional({ example: 'sara.secretariat@ecoles360.com' })
  @IsOptional()
  @IsEmail({}, { message: 'L’adresse e-mail est invalide.' })
  @MaxLength(160)
  email?: string;

  @ApiPropertyOptional({ example: 'Sara Sabri' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Le nom du titulaire ne peut pas être vide.' })
  @MaxLength(120)
  nom?: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Ligne directe — `null` la retire, et le conseiller disparaît de la bannière.',
  })
  @ValidateIf((_, valeur) => valeur !== null && valeur !== undefined)
  @Matches(/^(?:\+212[\s-]?|0)([5-7])[\s-]?(\d[\s-]?){8}$/, {
    message: 'Le numéro de téléphone marocain est invalide.',
  })
  @MaxLength(30)
  telephone?: string | null;

  /**
   * `null` RAMÈNE LE COMPTE AU PARAMÈTRE GLOBAL (RG18), ce qui n'est pas la
   * même chose que `0` — zéro veut dire « aucune commission », et c'est une
   * décision, pas une absence de décision.
   */
  @ApiPropertyOptional({
    nullable: true,
    description: 'Taux de commission propre — commercial seulement. `null` suit le taux global.',
  })
  @ValidateIf((_, valeur) => valeur !== null && valeur !== undefined)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Le taux de commission doit être un pourcentage.' })
  @Min(0, { message: 'Le taux de commission ne peut pas être négatif.' })
  @Max(100, { message: 'Le taux de commission ne peut pas dépasser 100 %.' })
  commission_pct?: number | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Établissement rattaché — secrétariat seulement. `null` le détache.',
  })
  @ValidateIf((_, valeur) => valeur !== null && valeur !== undefined)
  @IsString()
  etablissement_id?: string | null;
}

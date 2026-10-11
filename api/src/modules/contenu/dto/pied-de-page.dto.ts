import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

/**
 * Les plateformes que la maquette dessine dans le pied de page, dans son
 * ordre — six pastilles sous la signature.
 *
 * LA MÊME LISTE QUE POUR LES RÉSEAUX D'UN ÉTABLISSEMENT
 * (`ReseauxSociauxValides`), et ce n'est pas une coïncidence : le jeu
 * d'icônes du front est commun aux deux, et en accepter une septième ici
 * afficherait une pastille vide.
 */
export const PLATEFORMES = [
  'facebook',
  'instagram',
  'linkedin',
  'youtube',
  'tiktok',
  'web',
] as const;

export type Plateforme = (typeof PLATEFORMES)[number];

/**
 * Valide une adresse de réseau social.
 *
 * `new URL` PLUTÔT QU'UNE EXPRESSION RÉGULIÈRE : c'est l'analyseur du
 * navigateur, donc exactement ce qui décidera du sort de l'`href`. Et ce sont
 * bien des `href` : ces liens partent dans le pied de page de CHAQUE page
 * publique. Un `javascript:` y serait servi à tous les visiteurs du site, pas
 * seulement à ceux d'une fiche.
 */
@ValidatorConstraint({ name: 'adresseDeReseau' })
export class AdresseDeReseau implements ValidatorConstraintInterface {
  validate(valeur: unknown): boolean {
    if (typeof valeur !== 'string') return false;

    try {
      const url = new URL(valeur);

      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }

  defaultMessage(): string {
    return 'L’adresse doit commencer par http:// ou https://.';
  }
}

export class ReseauSocialDto {
  @ApiProperty({ enum: PLATEFORMES, example: 'facebook' })
  @IsIn(PLATEFORMES, {
    message: `La plateforme doit être ${PLATEFORMES.join(', ')}.`,
  })
  plateforme!: Plateforme;

  @ApiProperty({ example: 'https://facebook.com/ecoles360' })
  @IsString()
  @IsNotEmpty({ message: 'L’adresse est obligatoire.' })
  @MaxLength(300)
  @Validate(AdresseDeReseau)
  url!: string;

  /**
   * Infobulle de la pastille — « Facebook » par défaut côté front.
   *
   * Utile pour un compte régional (« Facebook Maroc ») ou pour la pastille
   * `web`, dont « Site web » ne dit pas grand-chose quand on en a deux.
   */
  @ApiPropertyOptional({ example: 'Facebook' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  libelle?: string;
}

export class BlocsPiedDePageDto {
  @ApiProperty({ description: 'Le paragraphe de présentation, sous le logo.' })
  @IsString()
  @IsNotEmpty({ message: 'La signature est obligatoire.' })
  @MaxLength(400)
  signature!: string;

  /**
   * LES RÉSEAUX D'ÉCOLES360, PAS CEUX D'UN ÉTABLISSEMENT. Les seconds vivent
   * sur la fiche (`etablissements.socials`) et sont proposés par
   * l'établissement lui-même ; ceux-ci engagent la plateforme et ne se
   * modifient que depuis l'administration.
   *
   * Vide : la rangée de pastilles disparaît. C'est l'état de départ —
   * personne n'a encore fourni les comptes d'écoles360 —, et afficher six
   * pastilles mortes vaudrait moins que n'en afficher aucune.
   */
  @ApiProperty({ type: [ReseauSocialDto], description: 'Vide : aucune pastille affichée.' })
  @IsArray()
  @ArrayMaxSize(PLATEFORMES.length)
  @ValidateNested({ each: true })
  @Type(() => ReseauSocialDto)
  reseaux!: ReseauSocialDto[];
}

export class PiedDePageDto {
  @ApiProperty({ example: 'Pied de page' })
  @IsString()
  @IsNotEmpty({ message: 'Le titre est obligatoire.' })
  @MaxLength(160)
  titre!: string;

  @ApiProperty({ type: BlocsPiedDePageDto })
  @ValidateNested()
  @Type(() => BlocsPiedDePageDto)
  blocs!: BlocsPiedDePageDto;
}

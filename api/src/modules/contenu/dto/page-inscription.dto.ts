import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/**
 * `PUT /admin/pages/inscription` — la page entière, pas un fragment.
 *
 * CHAQUE BLOC EST DÉCLARÉ, JUSQU'AU DERNIER CHAMP, comme pour « À propos ».
 * `blocs` est un Json en base : sans ces classes, n'importe quelle clé
 * passerait et finirait publiée sur la page que lisent les directeurs
 * d'établissement avant de payer.
 *
 * POURQUOI CETTE PAGE EST PILOTÉE DEPUIS LE BACK-OFFICE. Les témoignages, les
 * chiffres de résultats et la FAQ étaient écrits en dur dans le composant —
 * donc invisibles au client et impossibles à corriger sans livraison. Or ce
 * sont précisément les contenus qui vieillissent : un témoignage de directeur
 * qui a quitté l'établissement, un « 85 000 parents » qui n'est plus vrai.
 * Un argument commercial faux coûte plus cher que pas d'argument du tout.
 */

/** Un argument de vente — les quatre cartes sous l'accroche. */
export class AvantageDto {
  @ApiProperty({ example: 'Plus de visibilité' })
  @IsString()
  @IsNotEmpty({ message: 'Le titre d’un avantage est obligatoire.' })
  @MaxLength(80)
  titre!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Le texte d’un avantage est obligatoire.' })
  @MaxLength(300)
  texte!: string;

  /**
   * Icône du jeu du design system — `eye`, `users`, `bar-chart`, `check-circle`…
   *
   * LIBRE, MAIS RABATTUE CÔTÉ FRONT sur une icône générique si le nom est
   * inconnu : le jeu n'en compte que 38, et une faute de frappe ne doit pas
   * laisser un trou dans la page.
   */
  @ApiPropertyOptional({ example: 'eye' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  icone?: string;
}

/** Une des trois étapes — « Créez votre fiche », « Validation sous 48 h »… */
export class EtapeDto {
  @ApiProperty({ example: 'Créez votre fiche' })
  @IsString()
  @IsNotEmpty({ message: 'Le titre d’une étape est obligatoire.' })
  @MaxLength(80)
  titre!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Le texte d’une étape est obligatoire.' })
  @MaxLength(300)
  texte!: string;
}

/** Un chiffre de la bande de résultats — « +38 % », « 48 h »… */
export class ChiffreDto {
  @ApiProperty({ example: '+38 %' })
  @IsString()
  @IsNotEmpty({ message: 'La valeur d’un chiffre est obligatoire.' })
  @MaxLength(20)
  valeur!: string;

  @ApiProperty({ example: 'de contacts en moyenne après 3 mois' })
  @IsString()
  @IsNotEmpty({ message: 'Le libellé d’un chiffre est obligatoire.' })
  @MaxLength(120)
  libelle!: string;
}

/**
 * Un témoignage de directeur.
 *
 * SANS PHOTO, comme l'équipe de « À propos » : aucune route ne téléverse
 * d'image pour cette page, et accepter une URL libre publierait sur le site
 * une image hébergée n'importe où. Le front affiche les initiales.
 */
export class TemoignageDto {
  @ApiProperty({ example: 'Rachid A.' })
  @IsString()
  @IsNotEmpty({ message: 'Le nom d’un témoignage est obligatoire.' })
  @MaxLength(80)
  nom!: string;

  @ApiProperty({ example: 'Directeur, Lycée Al Massira' })
  @IsString()
  @IsNotEmpty({ message: 'La fonction d’un témoignage est obligatoire.' })
  @MaxLength(120)
  fonction!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Le texte d’un témoignage est obligatoire.' })
  @MaxLength(600)
  texte!: string;
}

/** Une question de la FAQ destinée aux établissements. */
export class QuestionInscriptionDto {
  @ApiProperty({ example: 'Combien de temps pour publier ma fiche ?' })
  @IsString()
  @IsNotEmpty({ message: 'La question est obligatoire.' })
  @MaxLength(200)
  question!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'La réponse est obligatoire.' })
  @MaxLength(1500)
  reponse!: string;
}

export class BlocsInscriptionDto {
  @ApiProperty({ description: 'Le grand titre de la page.' })
  @IsString()
  @IsNotEmpty({ message: 'L’accroche est obligatoire.' })
  @MaxLength(200)
  accroche!: string;

  @ApiProperty({ description: 'Le paragraphe sous l’accroche.' })
  @IsString()
  @IsNotEmpty({ message: 'Le sous-titre est obligatoire.' })
  @MaxLength(400)
  sous_titre!: string;

  @ApiProperty({ type: [AvantageDto], description: 'Vide : la rangée est masquée.' })
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => AvantageDto)
  avantages!: AvantageDto[];

  @ApiProperty({ type: [EtapeDto] })
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => EtapeDto)
  etapes!: EtapeDto[];

  @ApiProperty({ type: [ChiffreDto], description: 'Vide : la bande est masquée.' })
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => ChiffreDto)
  chiffres!: ChiffreDto[];

  @ApiProperty({ type: [TemoignageDto], description: 'Vide : la section est masquée.' })
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => TemoignageDto)
  temoignages!: TemoignageDto[];

  @ApiProperty({ type: [QuestionInscriptionDto], description: 'Vide : la section est masquée.' })
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => QuestionInscriptionDto)
  faq!: QuestionInscriptionDto[];
}

export class PageInscriptionDto {
  @ApiProperty({ example: 'Inscrire mon établissement' })
  @IsString()
  @IsNotEmpty({ message: 'Le titre de la page est obligatoire.' })
  @MaxLength(160)
  titre!: string;

  @ApiProperty({ type: BlocsInscriptionDto })
  @ValidateNested()
  @Type(() => BlocsInscriptionDto)
  blocs!: BlocsInscriptionDto;
}

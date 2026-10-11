import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

/**
 * `POST /inscriptions/debut` — première étape du formulaire public.
 *
 * DEUX CHAMPS, ET C'EST TOUT CE QU'IL FAUT POUR RAPPELER QUELQU'UN. La
 * maquette ouvre sur « Laissez-nous votre numéro et votre nom au minimum, et
 * on vous rappelle » : c'est la promesse, et cette route la tient. Un
 * directeur qui s'arrête là laisse désormais une trace que le commercial peut
 * rattraper d'un appel — avant, il ne laissait rien.
 *
 * LE CONSENTEMENT EST ICI, PAS À L'ÉTAPE SUIVANTE, et c'est un écart ASSUMÉ
 * avec la maquette, qui le place sous le second écran. Il est imposé par la
 * loi : à partir du moment où ce numéro est enregistré, il est collecté, et
 * la RG09 exige un consentement explicite au moment de la collecte. Le
 * demander après coup reviendrait à conserver une donnée personnelle le temps
 * de savoir si on en avait le droit.
 */
export class DebutInscriptionDto {
  @ApiProperty({ example: 'Jalal El Amrani' })
  @IsString()
  @IsNotEmpty({ message: 'Votre nom est obligatoire.' })
  @MaxLength(120)
  contact_nom!: string;

  @ApiProperty({ example: '0661234567' })
  @IsString()
  @IsNotEmpty({ message: 'Votre téléphone est obligatoire.' })
  // Le même motif que partout ailleurs : 06/07 mobile, 05 fixe, avec ou sans
  // +212, espaces tolérés.
  @Matches(/^(?:\+212[\s-]?|0)([5-7])[\s-]?(\d[\s-]?){8}$/, {
    message: 'Le numéro de téléphone marocain est invalide.',
  })
  @MaxLength(30)
  telephone!: string;

  @ApiProperty({
    description:
      'Consentement explicite au rappel téléphonique (loi 09-08). ' +
      'Obligatoirement true — le numéro n’est pas enregistré sans lui.',
  })
  // @Equals(true) et non @IsBoolean() : un `false` doit être REFUSÉ, pas
  // enregistré. Sans consentement, la collecte est illégale (RG09).
  @Equals(true, { message: 'Votre accord est nécessaire pour que nous vous rappelions.' })
  consentement!: boolean;
}

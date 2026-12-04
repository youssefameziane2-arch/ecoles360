import { Module } from '@nestjs/common';
import { FacturationModule } from '../facturation/facturation.module';
import { SponsoringsModule } from '../sponsorings/sponsorings.module';
import { EtablissementsController } from './etablissements.controller';
import { EtablissementsService } from './etablissements.service';
import { TracesRechercheService } from './traces-recherche.service';

/**
 * Domaine « établissements » — livrable 7 §3.
 *
 * Le service est exporté : les modules `avis` et `contacts` doivent vérifier
 * qu'une fiche est publiée avant d'accepter un dépôt, et cette règle (RG03)
 * n'a qu'une implémentation.
 */
/*
  `FacturationModule` EST IMPORTÉ POUR UNE SEULE MÉTHODE — compter une vue de
  la page profil (RG12). L'import va dans ce sens-là et jamais dans l'autre :
  la facturation n'a pas besoin de la recherche publique, et l'inverse ferait
  un cycle que Nest refuse au démarrage.
*/
@Module({
  imports: [SponsoringsModule, FacturationModule],
  controllers: [EtablissementsController],
  providers: [EtablissementsService, TracesRechercheService],
  exports: [EtablissementsService],
})
export class EtablissementsModule {}

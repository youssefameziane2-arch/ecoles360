import { Module } from '@nestjs/common';
import { AuditService } from '../../common/audit/audit.service';
import { CrmService } from './crm.service';
import { CrmLectureService } from './crm-lecture.service';
import { CrmController } from './crm.controller';
import { ParametresFacturationService } from '../admin/parametres-facturation.service';

/**
 * CRM commercial d'écoles360 — prospects, relances, commissions (RG17, RG18).
 *
 * `AuditService` est déclaré ici, pas importé : il n'est exporté par aucun
 * module global, et chaque module qui journalise le fournit lui-même. L'oubli
 * ne se voit pas au typage — il fait échouer Nest au démarrage.
 */
@Module({
  controllers: [CrmController],
  // `ParametresFacturationService` est déclaré ici, pas importé depuis
  // `AdminModule` : celui-ci importe déjà ce module-ci, et le faire dans les
  // deux sens créerait le cycle que Nest refuse au démarrage. C'est déjà le
  // choix retenu par `FacturationModule`, pour la même raison.
  providers: [CrmService, CrmLectureService, ParametresFacturationService, AuditService],
  exports: [CrmService, CrmLectureService],
})
export class CrmModule {}

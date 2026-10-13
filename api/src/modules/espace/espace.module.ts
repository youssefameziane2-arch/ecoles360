import { Module } from '@nestjs/common';
import { AuditService } from '../../common/audit/audit.service';
import { PhotosModule } from '../photos/photos.module';
import { EspaceController } from './espace.controller';
import { EspaceService } from './espace.service';
import { FacturationEspaceService } from './facturation-espace.service';
import { FicheProposalService } from './fiche-proposal.service';

/**
 * Espace connecté établissement — livrable 7 §3, avenant 3.
 *
 * `EspaceService` est EXPORTÉ depuis le 13 octobre 2026 : le back-office y lit
 * les demandes de contact de TOUT LE SITE pour le secrétariat, qui n'est plus
 * rattaché à une école. Une seconde implémentation aurait fait diverger la
 * file de traitement (RG09) selon l'écran par lequel on y entre.
 */
@Module({
  imports: [PhotosModule],
  controllers: [EspaceController],
  providers: [EspaceService, FacturationEspaceService, FicheProposalService, AuditService],
  exports: [EspaceService, FicheProposalService, AuditService],
})
export class EspaceModule {}

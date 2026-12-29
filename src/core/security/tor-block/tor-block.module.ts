import { Module } from '@nestjs/common';
import { TorExitNodesService } from './tor-exit-nodes.service.js';

// YO AGRUPO EL CRON DE LA LISTA DE TOR COMO MODULO DE DOMINIO.
@Module({
  providers: [TorExitNodesService],
  exports: [TorExitNodesService],
})
export class TorBlockModule {}

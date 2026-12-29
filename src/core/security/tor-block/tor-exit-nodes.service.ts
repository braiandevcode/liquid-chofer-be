import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { torExitNodesStore } from './tor-exit-nodes.store.js';

@Injectable()
export class TorExitNodesService implements OnModuleInit {
  private readonly logger = new Logger(TorExitNodesService.name);
  // YO EVITO QUE DOS REFRESH SE PISEN DENTRO DE LA MISMA INSTANCIA.
  private running = false;

  // YO CARGO LA LISTA AL ARRANCAR ANTES DE ACEPTAR TRAFICO; SI FALLA, EL APP IGUAL LEVANTA.
  async onModuleInit(): Promise<void> {
    await this.refreshTorExitNodes();
  }

  // YO REFRESCO LA LISTA CADA HORA USANDO EL SCHEDULER YA REGISTRADO EN APP MODULE.
  @Cron(CronExpression.EVERY_HOUR)
  async refreshTorExitNodes(): Promise<void> {
    if (this.running) return;
    this.running = true;

    try {
      await torExitNodesStore.refresh();
      const { size, lastUpdateOk } = torExitNodesStore.status();
      // YO LOGGEO SOLO TAMANO Y RESULTADO, SIN IPs NI DATOS SENSIBLES.
      if (lastUpdateOk) {
        this.logger.log(`Lista de nodos Tor actualizada (${size}).`);
      } else {
        this.logger.warn(
          `No se pudo actualizar la lista de nodos Tor; se conserva la anterior (${size}).`,
        );
      }
    } finally {
      this.running = false;
    }
  }
}

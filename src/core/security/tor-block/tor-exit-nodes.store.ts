import { isIP } from 'node:net';
import { normalizeIp } from '@nestjs/throttler';

// YO FIJO LA FUENTE OFICIAL Y UN TIMEOUT PARA NO BLOQUEAR EL ARRANQUE NI EL REQUEST.
export const TOR_LIST_URL = 'https://check.torproject.org/torbulkexitlist';
export const TOR_REFRESH_TIMEOUT_MS = 10_000;

// YO RECIBO EL ABORTSIGNAL PARA PODER INYECTAR EL FETCH EN LOS TESTS.
export type TTorListFetcher = (signal: AbortSignal) => Promise<string>;

const defaultFetcher: TTorListFetcher = async (signal: AbortSignal): Promise<string> => {
  const response: Response = await fetch(TOR_LIST_URL, { signal });
  if (!response.ok) {
    throw new Error(`La lista de Tor respondió ${response.status}`);
  }
  return response.text();
};

// YO NORMALIZO IGUAL QUE EL THROTTLER PERO CON /128 PARA NO SOBREBLOQUEAR SUBREDES /64 EN IPv6.
const normalizeTorIp = (rawIp: string): string | null => {
  const candidate: string = rawIp.trim();
  if (!candidate || candidate.startsWith('#') || isIP(candidate) === 0) return null;
  return normalizeIp(candidate, 128);
};

// YO PARSEO EL TEXTO PLANO (UNA IP POR LINEA) DESCARTANDO VACIAS, COMENTARIOS Y LINEAS INVALIDAS.
export const parseTorExitList = (text: string): Set<string> => {
  const parsed: Set<string> = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const normalized: string | null = normalizeTorIp(line);
    if (normalized) parsed.add(normalized);
  }
  return parsed;
};

// YO MANTENGO EL SET EN MEMORIA PARA LOOKUP O(1) Y CONSERVO LA LISTA ANTERIOR ANTE FALLOS.
export class TorExitNodesStore {
  private exitNodes: ReadonlySet<string> = new Set<string>();
  private lastUpdateOk = false;

  async refresh(fetcher: TTorListFetcher = defaultFetcher): Promise<void> {
    const controller: AbortController = new AbortController();
    const timeout: ReturnType<typeof setTimeout> = setTimeout(
      () => controller.abort(),
      TOR_REFRESH_TIMEOUT_MS,
    );

    try {
      const updated: Set<string> = parseTorExitList(await fetcher(controller.signal));
      // YO DESCONFIO DE UNA LISTA VACIA: PUEDE SER UN ERROR SILENCIOSO DEL ORIGEN.
      if (updated.size === 0) {
        this.lastUpdateOk = false;
        return;
      }
      this.exitNodes = updated;
      this.lastUpdateOk = true;
    } catch {
      // YO HAGO FAIL-OPEN: UN FALLO EXTERNO NO DEBE BLOQUEAR TODO EL TRAFICO.
      this.lastUpdateOk = false;
    } finally {
      clearTimeout(timeout);
    }
  }

  has(rawIp: string): boolean {
    const normalized: string | null = normalizeTorIp(rawIp);
    return normalized !== null && this.exitNodes.has(normalized);
  }

  status(): { size: number; lastUpdateOk: boolean } {
    return { size: this.exitNodes.size, lastUpdateOk: this.lastUpdateOk };
  }
}

// YO COMPARTO UNA SOLA INSTANCIA EN EL PROCESO PARA QUE EL MIDDLEWARE Y EL CRON VEAN EL MISMO SET.
export const torExitNodesStore: TorExitNodesStore = new TorExitNodesStore();

// YO CONSULTO EL SET CON LA MISMA NORMALIZACION QUE APLIQUE AL CARGAR LA LISTA.
export const isTorExitNode = (ip: string | undefined): boolean =>
  typeof ip === 'string' && torExitNodesStore.has(ip);

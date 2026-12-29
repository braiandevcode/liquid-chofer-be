import { describe, expect, it, vi } from 'vitest';
import {
  parseTorExitList,
  TorExitNodesStore,
  type TTorListFetcher,
} from '../src/core/security/tor-block/tor-exit-nodes.store.js';

const TOR_SAMPLE = [
  '# lista de prueba',
  '',
  '185.220.101.1',
  '::ffff:185.220.101.2',
  '2001:DB8:85A3:8D3::1',
  'linea-invalida',
].join('\r\n');

const fetcherReturning = (text: string): TTorListFetcher =>
  vi.fn(async (_signal: AbortSignal) => text);

describe('store de nodos de salida de Tor', () => {
  it('parsea IPv4, IPv4 mapeada e IPv6 y descarta comentarios, vacías e inválidas', () => {
    const parsed: Set<string> = parseTorExitList(TOR_SAMPLE);

    expect(parsed.size).toBe(3);
    expect(parsed.has('185.220.101.1')).toBe(true);
    expect(parsed.has('185.220.101.2')).toBe(true);
    expect(parsed.has('2001:db8:85a3:8d3::1/128')).toBe(true);
  });

  it('carga la lista en memoria y permite lookup O(1) con IP normalizada', async () => {
    const store = new TorExitNodesStore();

    await store.refresh(fetcherReturning(TOR_SAMPLE));

    expect(store.has('185.220.101.1')).toBe(true);
    expect(store.has('2001:db8:85a3:8d3:0:0:0:1')).toBe(true);
    expect(store.has('8.8.8.8')).toBe(false);
    expect(store.status()).toEqual({ size: 3, lastUpdateOk: true });
  });

  it('conserva la lista anterior cuando la descarga falla', async () => {
    const store = new TorExitNodesStore();
    await store.refresh(fetcherReturning('185.220.101.1'));

    await store.refresh(vi.fn(async () => { throw new Error('red caída'); }));

    expect(store.has('185.220.101.1')).toBe(true);
    expect(store.status()).toEqual({ size: 1, lastUpdateOk: false });
  });

  it('conserva la lista anterior cuando el origen devuelve un texto vacío', async () => {
    const store = new TorExitNodesStore();
    await store.refresh(fetcherReturning('185.220.101.1'));

    await store.refresh(fetcherReturning('   \n# sin entradas\n'));

    expect(store.has('185.220.101.1')).toBe(true);
    expect(store.status()).toEqual({ size: 1, lastUpdateOk: false });
  });

  it('pasa un AbortSignal con timeout a la descarga', async () => {
    const store = new TorExitNodesStore();
    const fetcher = vi.fn(async (signal: AbortSignal) => {
      expect(signal.aborted).toBe(false);
      return '185.220.101.1';
    });

    await store.refresh(fetcher);

    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0]?.[0]).toBeInstanceOf(AbortSignal);
  });
});

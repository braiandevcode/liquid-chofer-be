import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { createTorBlockMiddleware } from '../src/core/security/tor-block/tor-block.middleware.js';
import { torExitNodesStore } from '../src/core/security/tor-block/tor-exit-nodes.store.js';

const runMiddleware = (ip?: string) => {
  const middleware = createTorBlockMiddleware();
  const req = { ip } as unknown as Request;
  const next = vi.fn() as unknown as NextFunction;
  const send = vi.fn();
  const status = vi.fn(() => ({ send }));
  const res = { status } as unknown as Response;

  middleware(req, res, next);
  return { next, status, send };
};

describe('middleware de bloqueo de nodos Tor', () => {
  it('responde 403 con el body exacto y corta la ejecución para un exit node IPv4', async () => {
    await torExitNodesStore.refresh(async () => '185.220.101.1\n2001:db8:85a3:8d3::1');

    const { next, status, send } = runMiddleware('185.220.101.1');

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(403);
    expect(send).toHaveBeenCalledWith('Acceso denegado.');
  });

  it('bloquea IPv4 mapeada en IPv6 y IPv6 equivalente a la lista', async () => {
    await torExitNodesStore.refresh(async () => '185.220.101.1\n2001:db8:85a3:8d3::1');

    const mapped = runMiddleware('::ffff:185.220.101.1');
    const ipv6 = runMiddleware('2001:DB8:85A3:8D3:0:0:0:1');

    expect(mapped.status).toHaveBeenCalledWith(403);
    expect(ipv6.status).toHaveBeenCalledWith(403);
    expect(mapped.next).not.toHaveBeenCalled();
    expect(ipv6.next).not.toHaveBeenCalled();
  });

  it('deja pasar IPs que no están en la lista y requests sin IP', async () => {
    await torExitNodesStore.refresh(async () => '185.220.101.1');

    const normal = runMiddleware('8.8.8.8');
    const unknown = runMiddleware(undefined);

    expect(normal.next).toHaveBeenCalledOnce();
    expect(normal.status).not.toHaveBeenCalled();
    expect(unknown.next).toHaveBeenCalledOnce();
    expect(unknown.status).not.toHaveBeenCalled();
  });

  it('conserva la lista anterior si la descarga devuelve un texto vacío', async () => {
    await torExitNodesStore.refresh(async () => '185.220.101.1');
    await torExitNodesStore.refresh(async () => '');

    const { next, status } = runMiddleware('185.220.101.1');

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(403);
  });
});

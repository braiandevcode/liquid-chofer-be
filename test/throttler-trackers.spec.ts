import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { JwtHelper } from '../src/shared/auth/jwt.helper.js';
import {
  createAuthenticatedSkipIf,
  createIpTracker,
  createSharedIpKeyGenerator,
  createUserAwareTracker,
} from '../src/core/common/throttling/throttler-trackers.js';

const createJwtHelperMock = (validToken: string, sub: string) =>
  ({
    verify: vi.fn((token: string) => {
      if (token !== validToken) throw new Error('Token inválido');
      return { sub, firebaseUid: 'firebase-1', email: 'chofer@example.com' };
    }),
  }) as unknown as JwtHelper;

const contextWithRequest = (req: Record<string, unknown>): ExecutionContext =>
  ({
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;

describe('trackers de throttling', () => {
  const jwtHelper = createJwtHelperMock('valid-token', 'user-sub-1');
  const tracker = createUserAwareTracker({ jwtHelper });

  it('usa el usuario ya resuelto por JwtAuthGuard cuando está disponible', () => {
    const req = { user: { id: 'db-user-1' }, ip: '203.0.113.10' };

    expect(tracker(req, contextWithRequest(req))).toBe('user:db-user-1');
  });

  it('agrupa por usuario cuando llega un Bearer válido antes del guard de auth', () => {
    const req = {
      headers: { authorization: 'Bearer valid-token' },
      ip: '203.0.113.10',
    };

    expect(tracker(req, contextWithRequest(req))).toBe('user:user-sub-1');
  });

  it('cae al bucket por IP cuando el Bearer es inválido', () => {
    const req = {
      headers: { authorization: 'Bearer invented-token' },
      ip: '203.0.113.10',
    };

    expect(tracker(req, contextWithRequest(req))).toBe('ip:203.0.113.10');
  });

  it('normaliza IPv6 a la subred /64', () => {
    const req = { ip: '2001:db8:85a3:8d3:1319:8a2e:370:7344' };

    expect(createIpTracker()(req)).toBe('ip:2001:db8:85a3:8d3::/64');
  });

  it('comparte la clave del límite por IP entre distintas rutas', () => {
    const generateKey = createSharedIpKeyGenerator();
    const contextA = { getClass: () => ({ name: 'A' }), getHandler: () => ({ name: 'one' }) } as unknown as ExecutionContext;
    const contextB = { getClass: () => ({ name: 'B' }), getHandler: () => ({ name: 'two' }) } as unknown as ExecutionContext;

    expect(generateKey(contextA, 'ip:203.0.113.10', 'unauthenticated')).toBe(
      generateKey(contextB, 'ip:203.0.113.10', 'unauthenticated'),
    );
  });

  it('salta el cupo por IP solo cuando el token o la sesión son válidos', () => {
    const skipIf = createAuthenticatedSkipIf({ jwtHelper });

    expect(
      skipIf(contextWithRequest({ headers: { authorization: 'Bearer valid-token' } })),
    ).toBe(true);
    expect(skipIf(contextWithRequest({ user: { id: 'db-user-1' } }))).toBe(true);
    expect(
      skipIf(contextWithRequest({ headers: { authorization: 'Bearer invented-token' } })),
    ).toBe(false);
    expect(skipIf(contextWithRequest({}))).toBe(false);
  });
});

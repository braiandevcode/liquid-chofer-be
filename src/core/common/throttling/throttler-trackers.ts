import type { ExecutionContext } from '@nestjs/common';
import { normalizeIp } from '@nestjs/throttler';
import type { Request } from 'express';
import { JwtHelper } from '../../../shared/auth/jwt.helper.js';

// Yo agrupo las dependencias que necesitan las funciones de throttling.
export interface IThrottlerTrackerDeps {
  readonly jwtHelper: JwtHelper;
}

// Yo extraigo el Bearer del encabezado sin tocar ninguna otra parte de la request.
const extractBearerToken = (request: Request): string | null => {
  const header: string | undefined = request.headers?.authorization;
  return typeof header === 'string' && header.startsWith('Bearer ')
    ? header.slice(7)
    : null;
};

// Yo resuelvo la IP normalizada (subred /64 en IPv6) igual que lo hace ThrottlerGuard.
const resolveClientIp = (request: Request): string => {
  const ip: unknown = request.ip;
  return typeof ip === 'string' && ip ? normalizeIp(ip) : 'unknown';
};

// Yo verifico solo la firma y expiración del JWT; la existencia del usuario la valida JwtAuthGuard.
const hasValidAccessToken = (jwtHelper: JwtHelper, request: Request): boolean => {
  const token: string | null = extractBearerToken(request);
  if (!token) return false;

  try {
    jwtHelper.verify(token);
    return true;
  } catch {
    return false;
  }
};

// Yo armo el tracker del límite por usuario:ThrottlerGuard corre antes que JwtAuthGuard,
// así que si todavía no está req.user, verifico el token para caer en el mismo bucket de usuario.
export const createUserAwareTracker = ({ jwtHelper }: IThrottlerTrackerDeps) =>
  (req: Record<string, unknown>, _context: ExecutionContext): string => {
    const request: Request = req as unknown as Request;
    const userId: unknown = (req.user as { id?: unknown } | undefined)?.id;
    if (typeof userId === 'string' && userId) return `user:${userId}`;

    const token: string | null = extractBearerToken(request);
    if (token) {
      try {
        const payload = jwtHelper.verify(token);
        if (typeof payload.sub === 'string' && payload.sub) return `user:${payload.sub}`;
      } catch {
        // Si el token es inválido, agrupo por IP en el límite por usuario.
      }
    }

    return `ip:${resolveClientIp(request)}`;
  };

// Yo agrupo siempre por IP para medir el abuso de peticiones no autenticadas.
export const createIpTracker = () =>
  (req: Record<string, unknown>): string =>
    `ip:${resolveClientIp(req as unknown as Request)}`;

// Yo uso una clave compartida entre rutas para que un mismo IP agote un único cupo global.
export const createSharedIpKeyGenerator = () =>
  (_context: ExecutionContext, tracker: string, _name: string): string =>
    `unauthenticated:${tracker}`;

// Yo salto el cupo por IP cuando hay un Bearer válido: esa request ya entra al límite por usuario.
export const createAuthenticatedSkipIf = ({ jwtHelper }: IThrottlerTrackerDeps) =>
  (context: ExecutionContext): boolean => {
    const request: Request = context.switchToHttp().getRequest<Request>();
    const userId: unknown = (
      request as unknown as { user?: { id?: unknown } }
    ).user?.id;
    return (
      (typeof userId === 'string' && Boolean(userId)) ||
      hasValidAccessToken(jwtHelper, request)
    );
  };

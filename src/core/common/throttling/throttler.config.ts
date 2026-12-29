import type { ThrottlerModuleOptions } from '@nestjs/throttler';
import { JwtHelper } from '../../../shared/auth/jwt.helper.js';
import {
  createAuthenticatedSkipIf,
  createIpTracker,
  createSharedIpKeyGenerator,
  createUserAwareTracker,
} from './throttler-trackers.js';

// Yo centralizo los límites para usar la misma configuración en la app y en los tests.
export const createThrottlerModuleOptions = (
  jwtHelper: JwtHelper,
): ThrottlerModuleOptions => ({
  throttlers: [
    // Límite por usuario autenticado (60 por minuto y por ruta, igual que antes).
    { name: 'default', ttl: 60_000, limit: 60 },
    // Límite adicional por IP antes de validar el JWT: frena Bearers inválidos.
    {
      name: 'unauthenticated',
      ttl: 60_000,
      limit: 60,
      getTracker: createIpTracker(),
      generateKey: createSharedIpKeyGenerator(),
      skipIf: createAuthenticatedSkipIf({ jwtHelper }),
    },
  ],
  errorMessage: 'Demasiadas solicitudes. Esperá un momento e intentá de nuevo.',
  getTracker: createUserAwareTracker({ jwtHelper }),
});

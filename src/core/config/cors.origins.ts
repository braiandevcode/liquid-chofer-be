import { isProduction } from './environment.js';

// Yo resuelvo la allowlist de orígenes y fallo rápido si en producción no hay valores explícitos.
export const resolveAllowedOrigins = (): string[] => {
  const configuredOrigins: string[] = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((origin: string) => origin.trim())
    .filter(Boolean);

  // En producción no acepto lista vacía ni '*': siempre exijo orígenes concretos.
  if (isProduction() && (configuredOrigins.length === 0 || configuredOrigins.includes('*'))) {
    throw new Error('CORS_ORIGIN debe contener orígenes explícitos en produccion.');
  }

  // En desarrollo mantengo el fallback del frontend local para no romper el arranque.
  return configuredOrigins.length > 0
    ? configuredOrigins
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];
};

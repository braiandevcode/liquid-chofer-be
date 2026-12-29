import type { NextFunction, Request, Response } from 'express';

// Yo rechazo cualquier Origin fuera de la allowlist, como defensa en profundidad detrás de CORS.
export const createOriginValidationMiddleware = (
  allowedOrigins: readonly string[],
) => {
  // Normalizo una sola vez para comparar siempre contra orígenes exactos.
  const allowed: Set<string> = new Set(
    allowedOrigins.map((origin: string) => origin.trim()).filter(Boolean),
  );

  return (req: Request, res: Response, next: NextFunction): void => {
    const origin: string | undefined = req.headers.origin;

    // Si no viene Origin (curl, mobile, servidor a servidor) dejo pasar: la sesión es Bearer, no cookie.
    if (!origin || allowed.has(origin.trim())) {
      next();
      return;
    }

    // No reflejo el origen recibido ni la allowlist en la respuesta.
    res.status(403).json({ statusCode: 403, message: 'Origen no permitido.' });
  };
};

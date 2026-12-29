import type { NextFunction, Request, Response } from 'express';
import { isTorExitNode } from './tor-exit-nodes.store.js';

// YO CORTO CUALQUIER REQUEST DESDE UN EXIT NODE DE TOR ANTES DE CORS, AUTH Y RUTAS.
export const createTorBlockMiddleware = () =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (isTorExitNode(req.ip)) {
      res.status(403).send('Acceso denegado.');
      return;
    }

    next();
  };

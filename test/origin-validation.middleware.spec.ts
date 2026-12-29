import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { createOriginValidationMiddleware } from '../src/core/config/origin-validation.middleware.js';

const ALLOWED_ORIGINS = ['https://app.liquidchofer.com', 'http://localhost:5173'];

const runMiddleware = (origin?: string) => {
  const middleware = createOriginValidationMiddleware(ALLOWED_ORIGINS);
  const req = { headers: origin === undefined ? {} : { origin } } as unknown as Request;
  const next = vi.fn() as unknown as NextFunction;
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const res = { status } as unknown as Response;

  middleware(req, res, next);
  return { next, status, json };
};

describe('validación explícita de Origin', () => {
  it('permite un origen de la allowlist', () => {
    const { next, status } = runMiddleware('https://app.liquidchofer.com');

    expect(next).toHaveBeenCalledOnce();
    expect(status).not.toHaveBeenCalled();
  });

  it('permite peticiones sin encabezado Origin (clientes no navegador)', () => {
    const { next, status } = runMiddleware();

    expect(next).toHaveBeenCalledOnce();
    expect(status).not.toHaveBeenCalled();
  });

  it('rechaza un origen externo con 403 sin reflejarlo', () => {
    const { next, status, json } = runMiddleware('https://evil.example');

    expect(next).not.toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({
      statusCode: 403,
      message: 'Origen no permitido.',
    });
  });

  it('rechaza prefijos o sufijos parecidos a un origen permitido', () => {
    const { status } = runMiddleware('https://app.liquidchofer.com.evil.example');

    expect(status).toHaveBeenCalledWith(403);
  });
});

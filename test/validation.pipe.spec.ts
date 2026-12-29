import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { afterEach, describe, expect, it } from 'vitest';
import { createGlobalValidationPipe } from '../src/core/config/validation.pipe.js';
import { SaveDraftDto } from '../src/module/journey-draft/dto/save-draft.dto.js';

const ORIGINAL_NODE_ENV: string | undefined = process.env.NODE_ENV;

afterEach(() => {
  if (ORIGINAL_NODE_ENV === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = ORIGINAL_NODE_ENV;
});

describe('respuestas de validación global', () => {
  it('en producción devuelve un mensaje genérico sin detallar el DTO', async () => {
    process.env.NODE_ENV = 'production';
    const pipe = createGlobalValidationPipe();

    const error = await pipe
      .transform({}, { type: 'body', metatype: SaveDraftDto })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadRequestException);
    const response = (error as BadRequestException).getResponse();
    expect(response).toEqual({
      statusCode: 400,
      message: 'Datos inválidos. Revisá los campos enviados.',
      error: 'Bad Request',
    });
  });

  it('en desarrollo conserva el detalle de los campos', async () => {
    process.env.NODE_ENV = 'development';
    const pipe = createGlobalValidationPipe();

    const error = await pipe
      .transform({}, { type: 'body', metatype: SaveDraftDto })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadRequestException);
    const response = (error as BadRequestException).getResponse() as {
      message: unknown[];
    };
    expect(JSON.stringify(response.message)).toContain('agencyPercent');
  });
});

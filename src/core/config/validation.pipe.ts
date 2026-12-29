import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { isProduction } from './environment.js';

// Yo construyo el pipe global: oculto la estructura del DTO en producción y la muestro al desarrollar.
export const createGlobalValidationPipe = (): ValidationPipe =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    // En producción devuelvo un mensaje breve; en dev/test conservo el detalle para debuggear.
    exceptionFactory: (errors: ValidationError[]) =>
      isProduction()
        ? new BadRequestException('Datos inválidos. Revisá los campos enviados.')
        : new BadRequestException(errors),
  });

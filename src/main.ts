import { NestFactory } from '@nestjs/core';
import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { json } from 'express';
import { AiEndpoint, ApiBasePath } from './core/config/config.endpoints.js';
import { resolveAllowedOrigins } from './core/config/cors.origins.js';
import { createOriginValidationMiddleware } from './core/config/origin-validation.middleware.js';
import { createGlobalValidationPipe } from './core/config/validation.pipe.js';
import { createTorBlockMiddleware } from './core/security/tor-block/tor-block.middleware.js';

async function bootstrap() {
  // CREO LA APP DE NEST
  const app:INestApplication<any> = await NestFactory.create(AppModule);

  // UN SOLO SALTO DE PROXY (EXPRESS DERIVA req.ip DEL ENCABEZADO REENVIADO)
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  // PRIMER MIDDLEWARE: BLOQUEO DE EXIT NODES DE TOR ANTES DE CORS, AUTH Y RUTAS.
  app.use(createTorBlockMiddleware());

  app.use(helmet());
  app.use(cookieParser());

  // LIMITE AMPLIO SOLO PARA EL CHAT
  app.use(`/${ApiBasePath.AI}/${AiEndpoint.CHAT}`, json({ limit: '5mb' }));
  
  //RESTO D ELA API, LIMITE BAJO
  app.use(json({ limit: '100kb' }));

  // CORS PARA CONSUMIR LA API DESDE EL FRONTEND
  const ORIGINS: string[] = resolveAllowedOrigins();

  // Defensa en profundidad: rechazo antes de CORS cualquier Origin fuera de la allowlist.
  app.use(createOriginValidationMiddleware(ORIGINS));

  // HABILITAR CORS
  app.enableCors({
    origin: ORIGINS,
    credentials: true,
  });

  // VALIDACION GLOBAL DE DATA OBJECT TRANSFER (DTO) => ESTADO 400
  app.useGlobalPipes(createGlobalValidationPipe());

  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();

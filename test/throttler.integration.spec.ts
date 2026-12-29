import 'reflect-metadata';
import { Controller, HttpCode, INestApplication, Put, UseGuards } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { JwtHelper } from '../src/shared/auth/jwt.helper.js';
import { AuthTokenModule } from '../src/core/common/auth-token.module.js';
import { createThrottlerModuleOptions } from '../src/core/common/throttling/throttler.config.js';
import { JwtAuthGuard } from '../src/module/auth/guards/jwt-auth.guard.js';
import { UsersService } from '../src/module/users/users.service.js';

@Controller('api/v1/journey-draft')
@UseGuards(ThrottlerGuard, JwtAuthGuard)
class TestDraftController {
  @Put()
  @HttpCode(200)
  save() {
    return { message: 'Borrador guardado.' };
  }

  @Put('per-user')
  @HttpCode(200)
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  savePerUser() {
    return { message: 'Borrador guardado.' };
  }
}

// Yo levanto solo el módulo de throttling y el guard real de JWT, sin MySQL ni Firebase.
describe('rate limiting previo a la autenticación', () => {
  let app: INestApplication<Server>;
  let jwtHelper: JwtHelper;

  beforeAll(async () => {
    const usersServiceMock = {
      findById: vi.fn(async (id: string) =>
        id === 'user-1' || id === 'user-2'
          ? {
              id,
              firebaseUid: `firebase-${id}`,
              email: `${id}@example.com`,
              displayName: 'Chofer',
              photoUrl: null,
            }
          : null,
      ),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'unit-test-secret' })],
        }),
        AuthTokenModule,
        ThrottlerModule.forRootAsync({
          inject: [JwtHelper],
          useFactory: createThrottlerModuleOptions,
        }),
      ],
      controllers: [TestDraftController],
      providers: [
        JwtAuthGuard,
        { provide: UsersService, useValue: usersServiceMock },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
    await app.init();
    jwtHelper = moduleRef.get(JwtHelper);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('responde 401 a un Bearer inválido sin agotar el límite en el primer intento', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/journey-draft')
      .set('Authorization', 'Bearer invented-token')
      .set('X-Forwarded-For', '203.0.113.10')
      .expect(401);
  });

  it('respondió 429 al repetir Bearers inválidos desde la misma IP', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 61; attempt++) {
      const res = await request(app.getHttpServer())
        .put('/api/v1/journey-draft')
        .set('Authorization', `Bearer invented-token-${attempt}`)
        .set('X-Forwarded-For', '203.0.113.11');
      statuses.push(res.status);
    }

    expect(statuses.slice(0, 60)).toEqual(Array(60).fill(401));
    expect(statuses[60]).toBe(429);
  });

  it('mantiene el límite aislado por usuario con tokens válidos', async () => {
    const tokenFor = (sub: string): string =>
      jwtHelper.signAccess({
        sub,
        firebaseUid: `firebase-${sub}`,
        email: `${sub}@example.com`,
      });

    for (const sub of ['user-1', 'user-2']) {
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await request(app.getHttpServer())
          .put('/api/v1/journey-draft/per-user')
          .set('Authorization', `Bearer ${tokenFor(sub)}`)
          .set('X-Forwarded-For', `198.51.100.${sub === 'user-1' ? 1 : 2}`);
        statuses.push(res.status);
      }
      expect(statuses).toEqual([200, 200, 429]);
    }
  });
});

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { dataSourceOptions } from './core/config/data-source.js';
import { AuthTokenModule } from './core/common/auth-token.module.js';
import { FirebaseModule } from './core/firebase/firebase.module.js';
import { AuthModule } from './module/auth/auth.module.js';
import { AiModule } from './module/ai/ai.module.js';
import { UsersModule } from './module/users/users.module.js';
import { ThrottlerModule } from '@nestjs/throttler'
import { UserSettingsModule } from './module/user-settings/settings.module.js';
import { JourneysModule } from './module/journeys/journeys.module.js';
import { JourneyDraftModule } from './module/journey-draft/journey-draft.module.js';
import { ScheduleModule } from '@nestjs/schedule';
import { HealthModule } from './core/health/health.module.js';
import { TorBlockModule } from './core/security/tor-block/tor-block.module.js';
import { JwtHelper } from './shared/auth/jwt.helper.js';
import { createThrottlerModuleOptions } from './core/common/throttling/throttler.config.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => dataSourceOptions,
    }),
    ScheduleModule.forRoot(),
    TorBlockModule,
    ThrottlerModule.forRootAsync({
      inject: [JwtHelper],
      useFactory: createThrottlerModuleOptions,
    }),

    // Modulos globales: health, Firebase y firmado/verificacion de sesiones.
    HealthModule,
    FirebaseModule,
    AuthTokenModule,
    // Modulos de dominio.
    UserSettingsModule,
    JourneysModule,
    JourneyDraftModule,
    UsersModule,
    AuthModule,
    AiModule,
  ],
})
export class AppModule { }

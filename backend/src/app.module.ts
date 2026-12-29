import { Module } from '@nestjs/common';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema } from './config/env.schema.js';
import { DatabaseModule } from './database/database.module.js';
import { JobsModule } from './jobs/jobs.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { RolesModule } from './roles/roles.module.js';
import { StorageModule } from './storage/storage.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DatabaseModule,
    JobsModule,
    StorageModule,
    AuthModule,
    RateLimitModule, // after AuthModule: it counts per signed-in user
    // Also after AuthModule. Its global guard refuses any route that doesn't say
    // who may use it: @Public(), @Can.Anyone() or @RequirePermission().
    AuthorizationModule.forRoot(),
    RolesModule,
    UsersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

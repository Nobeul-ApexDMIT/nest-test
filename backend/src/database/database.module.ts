import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../config/env.schema.js';
import { CreateUsers1798329600000 } from './migrations/1798329600000-create-users.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        type: 'better-sqlite3',
        database: config.get('DATABASE_FILE', { infer: true }),
        autoLoadEntities: true,
        synchronize: false,
        migrations: [CreateUsers1798329600000],
        migrationsRun: true,
      }),
    }),
  ],
})
export class DatabaseModule {}

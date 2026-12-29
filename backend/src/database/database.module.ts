import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../config/env.schema.js';
import { AddPermissionModule1798336800000 } from './migrations/1798336800000-add-permission-module.js';
import { AddUserAvatar1798340400000 } from './migrations/1798340400000-add-user-avatar.js';
import { AddRoles1798333200000 } from './migrations/1798333200000-add-roles.js';
import { CreateUsers1798329600000 } from './migrations/1798329600000-create-users.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        type: 'postgres',
        host: config.get('DB_HOST', { infer: true }),
        port: config.get('DB_PORT', { infer: true }),
        username: config.get('DB_USERNAME', { infer: true }),
        password: config.get('DB_PASSWORD', { infer: true }),
        database: config.get('DB_DATABASE', { infer: true }),
        autoLoadEntities: true,
        synchronize: false,
        migrations: [
          CreateUsers1798329600000,
          AddRoles1798333200000,
          AddPermissionModule1798336800000,
          AddUserAvatar1798340400000,
        ],
        migrationsRun: true,
      }),
    }),
  ],
})
export class DatabaseModule {}

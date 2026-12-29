import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CreateUsers1798329600000 } from './migrations/1798329600000-create-users.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: process.env.DATABASE_FILE ?? 'data/app.db',
      autoLoadEntities: true,
      synchronize: false,
      migrations: [CreateUsers1798329600000],
      migrationsRun: true,
    }),
  ],
})
export class DatabaseModule {}

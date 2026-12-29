import { Module } from '@nestjs/common';
import { AppModule } from '../../app.module.js';
import { UsersModule } from '../../users/users.module.js';
import { UsersSeeder } from './users.seeder.js';

@Module({
  imports: [AppModule, UsersModule],
  providers: [UsersSeeder],
})
export class SeedModule {}

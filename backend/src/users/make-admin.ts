import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { RolesRepository } from '../roles/roles.repository.js';
import { UsersRepository } from './users.repository.js';
import { emailSchema } from './users.schemas.js';

/**
 * Gives an existing user the built-in admin role:
 *   npm run make-admin -- jane@example.com
 * The API can't create the first admin, since only an admin may appoint one.
 */
async function makeAdmin() {
  const email = emailSchema.parse(process.argv[2]);
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'warn', 'error'],
  });
  try {
    const user = await app.get(UsersRepository).findCredentials(email);
    if (!user) throw new Error(`No user with the email ${email}`);
    const role = await app.get(RolesRepository).findByName('admin');
    if (!role?.isSuper) throw new Error('The built-in admin role is missing');
    await app.get(UsersRepository).update(user.id, { roleId: role.id });
    new Logger('MakeAdmin').log(`${email} is now an admin`);
  } finally {
    await app.close();
  }
}
await makeAdmin();

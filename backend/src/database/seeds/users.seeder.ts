import { ConflictException, Injectable } from '@nestjs/common';
import { UsersService } from '../../users/users.service.js';

/** Every seeded user has this password. Development only. */
export const SEED_PASSWORD = 'Password123';

// More than the default page size of 20, so GET /users has a second page.
const NAMES = [
  'Jane Doe',
  'John Smith',
  'Amina Rahman',
  'Carlos Diaz',
  'Mei Chen',
  'Omar Farouk',
  'Priya Sharma',
  'Lucas Martin',
  'Sofia Rossi',
  'Noah Williams',
  'Fatima Khan',
  'Emma Brown',
  'Hiroshi Tanaka',
  'Olivia Jones',
  'Ali Hassan',
  'Anna Kowalska',
  'David Miller',
  'Nadia Islam',
  'Peter Novak',
  'Grace Lee',
  'Samuel Okafor',
  'Laura Garcia',
  'Imran Ahmed',
  'Ella Wilson',
  'Victor Petrov',
];

@Injectable()
export class UsersSeeder {
  constructor(private readonly usersService: UsersService) {}

  /** Adds the missing users and returns how many. Safe to run again. */
  async run(): Promise<number> {
    let created = 0;
    for (const name of NAMES) {
      const email = `${name.toLowerCase().replace(' ', '.')}@example.com`;
      try {
        await this.usersService.create({
          name,
          email,
          password: SEED_PASSWORD,
        });
        created += 1;
      } catch (error) {
        // Already seeded: leave that user as they are.
        if (!(error instanceof ConflictException)) throw error;
      }
    }
    return created;
  }
}

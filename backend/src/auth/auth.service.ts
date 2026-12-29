import {
  PasswordHasher,
  TokenService,
  type AccessTokenResult,
} from '@nestjs/authentication';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersRepository } from '../users/users.repository.js';
import type { Login } from './auth.schemas.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async login({ email, password }: Login): Promise<AccessTokenResult> {
    const found = await this.usersRepository.findCredentials(email);
    // Verify even without a user: a faster answer would reveal which emails exist.
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!found || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokenService.issue(String(found.id), { method: 'password' });
  }
}

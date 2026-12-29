import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import type { User } from '../users/user.entity.js';
import { UsersRepository } from '../users/users.repository.js';

// Tells the package what @CurrentUser() holds, and that we issue no refresh tokens.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    refreshTokens: false;
  }
}

/** Reads "Authorization: Bearer <token>" and loads the token's user. */
@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<User> {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  // Runs on every request, so the token of a deleted user stops working at once.
  protected validate({ sub }: JwtClaims): Promise<User | null> | null {
    return sub ? this.usersRepository.findById(Number(sub)) : null;
  }
}

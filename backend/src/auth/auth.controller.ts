import {
  CurrentUser,
  Public,
  type AccessTokenResult,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { StrictThrottle } from '../rate-limit/strict-throttle.decorator.js';
import { rolePermissions } from '../roles/permissions.js';
import type { UserResponse } from '../users/user-response.js';
import type { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { loginSchema, type Login } from './auth.schemas.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Public()
  @StrictThrottle()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(
    @Body({ schema: loginSchema }) body: Login,
  ): Promise<AccessTokenResult> {
    return this.authService.login(body);
  }

  /** The permissions let a frontend hide what this user can't do. */
  @Can.Anyone()
  @Get('me')
  async me(
    @CurrentUser() user: User,
  ): Promise<UserResponse & { permissions: string[] }> {
    return {
      ...(await this.usersService.toResponse(user)),
      permissions: rolePermissions(user.role),
    };
  }
}

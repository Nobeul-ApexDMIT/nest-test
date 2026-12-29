import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { UserPage, UserResponse } from './user-response.js';
import {
  createUserSchema,
  listUsersSchema,
  updateUserSchema,
  userIdSchema,
  type CreateUser,
  type ListUsers,
  type UpdateUser,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  create(
    @Body({ schema: createUserSchema }) body: CreateUser,
  ): Promise<UserResponse> {
    return this.usersService.create(body);
  }

  @Get()
  list(
    @Query({ schema: listUsersSchema }) query: ListUsers,
  ): Promise<UserPage> {
    return this.usersService.list(query);
  }

  @Get(':id')
  findOne(
    @Param('id', { schema: userIdSchema }) id: number,
  ): Promise<UserResponse> {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: userIdSchema }) id: number,
    @Body({ schema: updateUserSchema }) body: UpdateUser,
  ): Promise<UserResponse> {
    return this.usersService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', { schema: userIdSchema }) id: number): Promise<void> {
    return this.usersService.remove(id);
  }
}

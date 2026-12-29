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
import {
  createUserSchema,
  listUsersSchema,
  updateUserSchema,
  userIdSchema,
  type CreateUser,
  type ListUsers,
  type UpdateUser,
  type UserPage,
  type UserResponse,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  create(
    @Body({ schema: createUserSchema }) body: CreateUser,
  ): Promise<UserResponse> {
    return this.users.create(body);
  }

  @Get()
  list(
    @Query({ schema: listUsersSchema }) query: ListUsers,
  ): Promise<UserPage> {
    return this.users.list(query);
  }

  @Get(':id')
  findOne(
    @Param('id', { schema: userIdSchema }) id: number,
  ): Promise<UserResponse> {
    return this.users.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: userIdSchema }) id: number,
    @Body({ schema: updateUserSchema }) body: UpdateUser,
  ): Promise<UserResponse> {
    return this.users.update(id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', { schema: userIdSchema }) id: number): Promise<void> {
    return this.users.remove(id);
  }
}

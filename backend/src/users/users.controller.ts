import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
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
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { minutes, Throttle } from '@nestjs/throttler';
import { idParamSchema } from '../common/id.schema.js';
import { MAX_AVATAR_BYTES } from '../files/avatar-image.js';
import type { Upload } from '../files/files.repository.js';
import { PictureFilePipe } from '../files/picture-file.pipe.js';
import { StrictThrottle } from '../rate-limit/strict-throttle.decorator.js';
import { RequirePermission } from '../roles/require-permission.decorator.js';
import { assignRoleSchema, type AssignRole } from '../roles/roles.schemas.js';
import type { UserPage, UserResponse } from './user-response.js';
import type { User } from './user.entity.js';
import {
  createUserSchema,
  listUsersSchema,
  updateUserSchema,
  type CreateUser,
  type ListUsers,
  type UpdateUser,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // Sign-up: the caller has no token yet.
  @Public()
  @StrictThrottle()
  @Post()
  create(
    @Body({ schema: createUserSchema }) body: CreateUser,
  ): Promise<UserResponse> {
    return this.usersService.create(body);
  }

  @RequirePermission('users.read')
  @Get()
  list(
    @Query({ schema: listUsersSchema }) query: ListUsers,
  ): Promise<UserPage> {
    return this.usersService.list(query);
  }

  // Your own account needs no permission, so the service decides here and below.
  @Can.Anyone()
  @Get(':id')
  findOne(
    @CurrentUser() actor: User,
    @Param('id', { schema: idParamSchema }) id: number,
  ): Promise<UserResponse> {
    return this.usersService.findOne(actor, id);
  }

  @Can.Anyone()
  @Patch(':id')
  update(
    @CurrentUser() actor: User,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: updateUserSchema }) body: UpdateUser,
  ): Promise<UserResponse> {
    return this.usersService.update(actor, id, body);
  }

  /**
   * Your own profile picture: a multipart form with the image in "file",
   * of a type in ALLOWED_PICTURES (so no GIF) and at most 5 MB.
   * Answers 202 right away; a background job resizes and stores it.
   */
  @Can.Anyone()
  @Throttle({ default: { ttl: minutes(1), limit: 10 } })
  @Put('me/avatar')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
      defParamCharset: 'utf8', // or accented file names arrive garbled
    }),
  )
  setAvatar(
    @CurrentUser('id') id: number,
    @UploadedFile(PictureFilePipe) file: Upload,
  ): Promise<UserResponse> {
    return this.usersService.setAvatar(id, file);
  }

  @Can.Anyone()
  @Delete('me/avatar')
  removeAvatar(@CurrentUser('id') id: number): Promise<UserResponse> {
    return this.usersService.removeAvatar(id);
  }

  @RequirePermission('roles.assign')
  @Put(':id/role')
  assignRole(
    @CurrentUser() actor: User,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: assignRoleSchema }) { roleId }: AssignRole,
  ): Promise<UserResponse> {
    return this.usersService.assignRole(actor, id, roleId);
  }

  @Can.Anyone()
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() actor: User,
    @Param('id', { schema: idParamSchema }) id: number,
  ): Promise<void> {
    return this.usersService.remove(actor, id);
  }
}

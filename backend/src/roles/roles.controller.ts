import { CurrentUser } from '@nestjs/authentication';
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
} from '@nestjs/common';
import { idParamSchema } from '../common/id.schema.js';
import type { PermissionGroup } from './permission-response.js';
import type { RoleHolder } from './permissions.js';
import { RequirePermission } from './require-permission.decorator.js';
import type { RoleResponse } from './role-response.js';
import {
  createRoleSchema,
  updateRoleSchema,
  type CreateRole,
  type UpdateRole,
} from './roles.schemas.js';
import { RolesService } from './roles.service.js';

@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @RequirePermission('roles.read')
  @Get()
  list(): Promise<RoleResponse[]> {
    return this.rolesService.list();
  }

  /** What a role can be given, by module. Declared before :id, which would match it. */
  @RequirePermission('roles.read')
  @Get('permissions')
  listPermissions(): Promise<PermissionGroup[]> {
    return this.rolesService.listPermissions();
  }

  @RequirePermission('roles.read')
  @Get(':id')
  findOne(
    @Param('id', { schema: idParamSchema }) id: number,
  ): Promise<RoleResponse> {
    return this.rolesService.findOne(id);
  }

  @RequirePermission('roles.manage')
  @Post()
  create(
    @CurrentUser() actor: RoleHolder,
    @Body({ schema: createRoleSchema }) body: CreateRole,
  ): Promise<RoleResponse> {
    return this.rolesService.create(actor, body);
  }

  @RequirePermission('roles.manage')
  @Patch(':id')
  update(
    @CurrentUser() actor: RoleHolder,
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: updateRoleSchema }) body: UpdateRole,
  ): Promise<RoleResponse> {
    return this.rolesService.update(actor, id, body);
  }

  @RequirePermission('roles.manage')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() actor: RoleHolder,
    @Param('id', { schema: idParamSchema }) id: number,
  ): Promise<void> {
    return this.rolesService.remove(actor, id);
  }
}

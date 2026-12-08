import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminPolicy } from './admin.policy.js';
import { AdminService } from './admin.service.js';
import type { AuthUser } from '../users/user.types.js';
import {
  auditQuerySchema,
  idParamSchema,
  userListQuerySchema,
  userStatusSchema,
  type AuditQuery,
  type UserListQuery,
  type UserStatusBody,
} from './admin.schemas.js';

@ApiTags('admin')
@ApiBearerAuth()
@Can(AdminPolicy, 'manage')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('users')
  users(@Query({ schema: userListQuerySchema }) query: UserListQuery) {
    return this.admin.listUsers(query);
  }

  @Patch('users/:id/status')
  setStatus(
    @CurrentUser() admin: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: userStatusSchema }) body: UserStatusBody,
  ) {
    return this.admin.setStatus(admin, id, body);
  }

  @Get('audit-logs')
  auditLogs(@Query({ schema: auditQuerySchema }) query: AuditQuery) {
    return this.admin.auditLog(query);
  }
}

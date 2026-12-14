import { Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, TokenService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '../common/client-throttler.guard.js';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../users/user.types.js';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('me')
export class SessionsController {
  constructor(
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
  ) {}

  @Post('sign-out-everywhere')
  @HttpCode(204)
  @Can.Anyone()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Revoke every refresh token of the caller, on every device' })
  async signOutEverywhere(@CurrentUser() user: AuthUser) {
    await this.tokens.revokeAll(user.id);
    await this.audit.record({ action: 'auth.logout_all', actorId: user.id });
  }
}

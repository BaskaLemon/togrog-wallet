import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Throttle } from '../common/client-throttler.guard.js';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import {
  loginSchema,
  refreshSchema,
  registerSchema,
  type LoginBody,
  type RefreshBody,
  type RegisterBody,
} from './auth.schemas.js';

// Brute-force protection: a few attempts per minute per client IP (AUTH_RATE_LIMIT, default 5).
const STRICT = { default: { limit: () => Number(process.env.AUTH_RATE_LIMIT ?? 5), ttl: 60_000 } };

@ApiTags('auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Throttle(STRICT)
  @ApiOperation({ summary: 'Create an account and its wallet; returns tokens' })
  register(@Body({ schema: registerSchema }) body: RegisterBody) {
    return this.auth.register(body);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle(STRICT)
  @ApiOperation({ summary: 'Sign in with email and password' })
  login(@Body({ schema: loginSchema }) body: LoginBody) {
    return this.auth.login(body);
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Exchange a refresh token for a new pair (single use; reuse signs out the family)' })
  refresh(@Body({ schema: refreshSchema }) body: RefreshBody) {
    return this.auth.refresh(body.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Revoke a refresh token' })
  async logout(@Body({ schema: refreshSchema }) body: RefreshBody) {
    await this.auth.logout(body.refreshToken);
  }
}

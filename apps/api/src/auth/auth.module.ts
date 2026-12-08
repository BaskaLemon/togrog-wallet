import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { LoginAttempts } from './login-attempts.js';
import { PrismaRefreshTokenStore } from './prisma-refresh-token.store.js';
import { SessionsController } from './sessions.controller.js';
import { StepUpService } from './step-up.service.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController, SessionsController],
  providers: [AuthService, JwtAuth, PrismaRefreshTokenStore, LoginAttempts, StepUpService],
  exports: [StepUpService],
})
export class AuthModule {}

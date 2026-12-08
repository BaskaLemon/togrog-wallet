import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminPolicy } from './admin.policy.js';
import { AdminService } from './admin.service.js';

@Module({ controllers: [AdminController], providers: [AdminService, AdminPolicy] })
export class AdminModule {}

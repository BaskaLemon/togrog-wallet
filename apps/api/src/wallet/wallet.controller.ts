import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Throttle } from '../common/client-throttler.guard.js';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WalletService } from './wallet.service.js';
import type { AuthUser } from '../users/user.types.js';
import {
  historyQuerySchema,
  recipientQuerySchema,
  topUpSchema,
  transferSchema,
  type HistoryQuery,
  type RecipientQuery,
  type TopUpBody,
  type TransferBody,
} from './wallet.schemas.js';

@ApiTags('wallet')
@ApiBearerAuth()
@Can.Anyone() // every route here acts on the caller's own wallet only
@Controller('wallet')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  @Get()
  @ApiOperation({ summary: 'Balance, daily limit and how much was sent today' })
  get(@CurrentUser() user: AuthUser) {
    return this.wallet.getWallet(user);
  }

  @Get('recipient')
  @Throttle({ default: { limit: 20, ttl: 60_000 } }) // slows down enumerating who has an account
  @ApiOperation({ summary: 'Look up a recipient by email or phone before sending' })
  recipient(@Query({ schema: recipientQuerySchema }) query: RecipientQuery) {
    return this.wallet.findRecipient(query);
  }

  @Post('top-ups')
  @ApiOperation({ summary: 'Add money from a (simulated) card; idempotent per key' })
  topUp(@CurrentUser() user: AuthUser, @Body({ schema: topUpSchema }) body: TopUpBody) {
    return this.wallet.topUp(user, body);
  }

  @Post('transfers')
  @ApiOperation({ summary: 'Send money to another user by email or phone; idempotent per key' })
  transfer(@CurrentUser() user: AuthUser, @Body({ schema: transferSchema }) body: TransferBody) {
    return this.wallet.transfer(user, body);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Your ledger, newest first, with cursor paging' })
  history(@CurrentUser() user: AuthUser, @Query({ schema: historyQuerySchema }) query: HistoryQuery) {
    return this.wallet.history(user, query);
  }
}

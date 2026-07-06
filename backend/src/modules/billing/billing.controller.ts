import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Res,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { BillingService } from './billing.service';
import { BaseResponseDto } from '../../shared/dto/base-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { MerchantMemberGuard } from '../auth/guards/merchant-member.guard';
import { CheckoutDto } from './dto/checkout.dto';

@ApiTags('Billing')
@Controller()
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('public/plans')
  @ApiOperation({ summary: 'List public pricing plans' })
  async listPlans(): Promise<BaseResponseDto<unknown>> {
    const plans = await this.billingService.listPublicPlans();
    return new BaseResponseDto(plans);
  }

  @Get('admin/billing/current')
  @UseGuards(AuthGuard, MerchantMemberGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current billing status and usage' })
  async getCurrent(@Req() req: Request): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    const data = await this.billingService.getBillingCurrent(merchantId);
    return new BaseResponseDto(data);
  }

  @Post('admin/billing/checkout')
  @UseGuards(AuthGuard, MerchantMemberGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create payment checkout for plan upgrade' })
  async checkout(
    @Req() req: Request,
    @Body() dto: CheckoutDto,
  ): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    const result = await this.billingService.createCheckout(
      merchantId,
      dto.planCode,
      dto.provider,
    );
    return new BaseResponseDto(result);
  }

  @Get('billing/callback')
  @ApiOperation({ summary: 'Payment gateway callback (ZarinPal / MOCK)' })
  async callback(
    @Query() query: Record<string, string | undefined>,
    @Res() res: Response,
  ): Promise<void> {
    try {
      const result = await this.billingService.handleCallback(query);
      const status = result.status === 'success' ? 'success' : 'failed';
      res.redirect(this.billingService.getFrontendBillingUrl(status));
    } catch {
      res.redirect(this.billingService.getFrontendBillingUrl('failed'));
    }
  }
}
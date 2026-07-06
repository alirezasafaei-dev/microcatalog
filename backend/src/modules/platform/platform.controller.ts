import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { BaseResponseDto } from '../../shared/dto/base-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { PlatformAdminGuard } from '../auth/guards/platform-admin.guard';
import { RequirePlatformRoles } from '../auth/decorators/roles.decorator';
import { UpdateMerchantStatusDto } from './dto/update-merchant-status.dto';

@ApiTags('Platform')
@Controller('platform')
@UseGuards(AuthGuard, PlatformAdminGuard)
@ApiBearerAuth()
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Platform dashboard overview (MRR, tenants, recent audit)' })
  async getOverview(): Promise<BaseResponseDto<unknown>> {
    const data = await this.platformService.getOverview();
    return new BaseResponseDto(data);
  }

  @Get('merchants')
  @ApiOperation({ summary: 'List merchants (tenants) with filters' })
  async listMerchants(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('planCode') planCode?: string,
  ): Promise<BaseResponseDto<unknown>> {
    const data = await this.platformService.listMerchants({
      page,
      limit,
      search,
      status,
      planCode,
    });
    return new BaseResponseDto(data);
  }

  @Get('merchants/:id')
  @ApiOperation({ summary: 'Merchant detail with subscription and invoices' })
  async getMerchant(@Param('id') id: string): Promise<BaseResponseDto<unknown>> {
    const data = await this.platformService.getMerchantDetail(id);
    return new BaseResponseDto(data);
  }

  @Patch('merchants/:id/status')
  @ApiOperation({ summary: 'Suspend or activate a merchant' })
  async updateMerchantStatus(
    @Param('id') id: string,
    @Body() dto: UpdateMerchantStatusDto,
    @Req() req: Request,
  ): Promise<BaseResponseDto<unknown>> {
    const userId = (req as unknown as { userId: string }).userId;
    const data = await this.platformService.updateMerchantStatus(id, dto.status, userId);
    return new BaseResponseDto(data);
  }

  @Post('merchants/:id/impersonate')
  @RequirePlatformRoles('super_admin')
  @ApiOperation({ summary: 'Impersonate merchant owner (super_admin only)' })
  async impersonate(
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<BaseResponseDto<unknown>> {
    const userId = (req as unknown as { userId: string }).userId;
    const data = await this.platformService.impersonateMerchant(id, userId);
    return new BaseResponseDto(data);
  }

  @Get('audit')
  @ApiOperation({ summary: 'List audit events' })
  async listAudit(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('eventType') eventType?: string,
  ): Promise<BaseResponseDto<unknown>> {
    const data = await this.platformService.listAuditEvents({ page, limit, eventType });
    return new BaseResponseDto(data);
  }

  @Get('revenue')
  @ApiOperation({ summary: 'Revenue stats (MRR, churn, monthly revenue)' })
  async getRevenue(): Promise<BaseResponseDto<unknown>> {
    const data = await this.platformService.getRevenueStats();
    return new BaseResponseDto(data);
  }
}
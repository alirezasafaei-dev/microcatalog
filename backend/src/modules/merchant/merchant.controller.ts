import { Controller, Get, Patch, Body, UseGuards, Req, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { MerchantService } from './merchant.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import {
  MerchantProfileResponseDto,
  MerchantSettingsResponseDto,
  MerchantUpdateResponseDto,
} from './dto/merchant-response.dto';
import { BaseResponseDto } from '../../shared/dto/base-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';

@ApiTags('Admin Merchant')
@ApiBearerAuth()
@Controller('admin/merchant')
@UseGuards(AuthGuard, AdminGuard)
export class MerchantController {
  constructor(private readonly merchantService: MerchantService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get merchant profile' })
  @ApiResponse({ type: BaseResponseDto<MerchantProfileResponseDto> })
  async getProfile(@Req() req: Request): Promise<BaseResponseDto<MerchantProfileResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const profile = await this.merchantService.getProfile(merchantId);
    return new BaseResponseDto(profile);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update merchant profile' })
  @ApiResponse({ type: BaseResponseDto<MerchantUpdateResponseDto> })
  async updateProfile(
    @Body() dto: UpdateProfileDto,
    @Req() req: Request,
  ): Promise<BaseResponseDto<MerchantUpdateResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const result = await this.merchantService.updateProfile(merchantId, dto);
    return new BaseResponseDto(result);
  }

  @Get('settings')
  @ApiOperation({ summary: 'Get merchant settings' })
  @ApiResponse({ type: BaseResponseDto<MerchantSettingsResponseDto> })
  async getSettings(@Req() req: Request): Promise<BaseResponseDto<MerchantSettingsResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const settings = await this.merchantService.getSettings(merchantId);
    return new BaseResponseDto(settings);
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update merchant settings' })
  @ApiResponse({ type: BaseResponseDto<MerchantUpdateResponseDto> })
  async updateSettings(
    @Body() dto: UpdateSettingsDto,
    @Req() req: Request,
  ): Promise<BaseResponseDto<MerchantUpdateResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const result = await this.merchantService.updateSettings(merchantId, dto);
    return new BaseResponseDto(result);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get merchant dashboard stats' })
  async getStats(@Req() req: Request): Promise<BaseResponseDto<any>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const stats = await this.merchantService.getStats(merchantId);
    return new BaseResponseDto(stats);
  }
}

@ApiTags('Public Merchant')
@Controller('public/merchants')
export class PublicMerchantController {
  constructor(private readonly merchantService: MerchantService) {}

  @Get(':slug')
  @ApiOperation({ summary: 'Get merchant public profile by slug' })
  @ApiParam({ name: 'slug', description: 'Merchant slug' })
  @ApiResponse({ type: BaseResponseDto })
  async getPublicProfile(@Param('slug') slug: string): Promise<BaseResponseDto<any>> {
    const profile = await this.merchantService.getPublicProfile(slug);
    return new BaseResponseDto(profile);
  }
}

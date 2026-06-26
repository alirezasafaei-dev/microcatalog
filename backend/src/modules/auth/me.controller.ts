import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiUnauthorizedResponse, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from './auth.guard';
import { CurrentMerchant as CurrentMerchantDecorator } from './current-merchant.decorator';
import { CurrentMerchant } from './auth.types';
import { MeResponseDto } from './dto/auth-response.dto';

@ApiTags('auth')
@Controller('me')
export class MeController {
  @Get()
  @ApiBearerAuth()
  @ApiOkResponse({ type: MeResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid, expired, or revoked bearer token' })
  @UseGuards(AuthGuard)
  getMe(@CurrentMerchantDecorator() current: CurrentMerchant) {
    return {
      merchant: {
        id: current.merchant.id,
        phone: current.merchant.phone,
        displayName: current.merchant.displayName,
        slug: current.merchant.slug,
        status: current.merchant.status,
        createdAt: current.merchant.createdAt,
        updatedAt: current.merchant.updatedAt,
      },
      session: {
        id: current.sessionId,
      },
    };
  }
}

import { Body, Controller, Get, Headers, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiUnauthorizedResponse, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { CurrentMerchant as CurrentMerchantDecorator } from './current-merchant.decorator';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { CurrentMerchant } from './auth.types';
import {
  AuthSessionResponseDto,
  CurrentSessionResponseDto,
  LogoutResponseDto,
  OtpRequestResponseDto,
} from './dto/auth-response.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('otp/request')
  @ApiOkResponse({ type: OtpRequestResponseDto })
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto.phone);
  }

  @Post('otp/verify')
  @ApiOkResponse({ type: AuthSessionResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid, expired, or exhausted OTP challenge' })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto.phone, dto.code);
  }

  @Get('session')
  @ApiBearerAuth()
  @ApiOkResponse({ type: CurrentSessionResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid, expired, or revoked bearer token' })
  @UseGuards(AuthGuard)
  getSession(@CurrentMerchantDecorator() current: CurrentMerchant) {
    return {
      merchant: {
        id: current.merchant.id,
        phone: current.merchant.phone,
        displayName: current.merchant.displayName,
        slug: current.merchant.slug,
        status: current.merchant.status,
      },
    };
  }

  @Post('logout')
  @ApiBearerAuth()
  @ApiOkResponse({ type: LogoutResponseDto })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid, expired, or revoked bearer token' })
  @UseGuards(AuthGuard)
  logout(@Headers('authorization') authorization: string) {
    return this.authService.logout(authorization.split(' ')[1]);
  }
}

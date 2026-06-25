import { Body, Controller, Get, Headers, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { CurrentMerchant as CurrentMerchantDecorator } from './current-merchant.decorator';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { CurrentMerchant } from './auth.types';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('otp/request')
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto.phone);
  }

  @Post('otp/verify')
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto.phone, dto.code);
  }

  @Get('session')
  @ApiBearerAuth()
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
  @UseGuards(AuthGuard)
  logout(@Headers('authorization') authorization: string) {
    return this.authService.logout(authorization.split(' ')[1]);
  }
}

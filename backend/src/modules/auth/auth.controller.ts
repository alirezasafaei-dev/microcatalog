// path: backend/src/modules/auth/auth.controller.ts
import {
  Controller,
  Post,
  Body,
  Req,
  Headers,
  Get,
  UseGuards,
  Delete,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { OtpRequestDto } from './dto/otp-request.dto';
import { OtpVerifyDto } from './dto/otp-verify.dto';
import { SessionResponseDto } from './dto/session-response.dto';
import { BaseResponseDto } from '../../shared/dto/base-response.dto';
import { AuthGuard } from './guards/auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('otp/request')
  @ApiOperation({ summary: 'Request an OTP for authentication' })
  @ApiResponse({
    status: 200,
    description: 'OTP sent successfully',
    type: BaseResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid phone number or rate limited',
  })
  async requestOtp(
    @Body() otpRequestDto: OtpRequestDto,
  ): Promise<BaseResponseDto<{ success: boolean; message: string }>> {
    const result = await this.authService.requestOtp(otpRequestDto.phone);
    return new BaseResponseDto(result);
  }

  @Post('otp/verify')
  @ApiOperation({ summary: 'Verify OTP and create session' })
  @ApiResponse({
    status: 200,
    description: 'OTP verified and session created',
    type: BaseResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid or expired OTP',
  })
  async verifyOtp(
    @Body() otpVerifyDto: OtpVerifyDto,
    @Req() req: Request,
    @Headers('user-agent') userAgent?: string,
  ): Promise<BaseResponseDto<SessionResponseDto>> {
    // Extract IP address from request
    const ipAddress = this.extractIpAddress(req);

    const sessionData = await this.authService.verifyOtp(
      otpVerifyDto.phone,
      otpVerifyDto.otp,
      userAgent,
      ipAddress || undefined,
    );

    return new BaseResponseDto(sessionData);
  }

  @Get('session')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current session information' })
  @ApiResponse({
    status: 200,
    description: 'Session information retrieved',
    type: BaseResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid or expired session',
  })
  async getSession(@Req() req: Request): Promise<BaseResponseDto<SessionResponseDto>> {
    const token = (req as unknown as { token: string }).token;
    const session = await this.authService.getSessionFromToken(token);
    if (!session) {
      throw new UnauthorizedException({
        code: 'AUTH_TOKEN_INVALID',
        message: 'Invalid or expired authentication token',
      });
    }
    return new BaseResponseDto(session);
  }

  @Delete('session')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout - revoke current session' })
  @ApiResponse({
    status: 200,
    description: 'Session revoked successfully',
    type: BaseResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid or expired session',
  })
  async logout(
    @Req() req: Request,
  ): Promise<BaseResponseDto<{ success: boolean; message: string }>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const token = (req as unknown as { token: string }).token;
    await this.authService.revokeSession(token);

    return new BaseResponseDto({
      success: true,
      message: 'Session revoked successfully',
    });
  }

  private extractIpAddress(req: Request): string | null {
    const headers = req.headers as unknown as Record<string, string | undefined>;

    // Check common proxy headers
    const forwardedFor = headers['x-forwarded-for'];
    if (forwardedFor) {
      return forwardedFor.split(',')[0].trim();
    }

    const realIp = headers['x-real-ip'];
    if (realIp) {
      return realIp;
    }

    // Fall back to socket address if available
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const socket = (req as any).socket;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    if (socket?.remoteAddress) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      return socket.remoteAddress as string;
    }

    return null;
  }
}

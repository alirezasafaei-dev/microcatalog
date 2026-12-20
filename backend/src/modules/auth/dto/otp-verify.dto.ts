// path: backend/src/modules/auth/dto/otp-verify.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { normalizeIranianPhone, normalizeOtp } from './normalize-phone';

export class OtpVerifyDto {
  @ApiProperty({
    description: 'Mobile number in international format (e.g., +1234567890)',
    example: '+1234567890',
  })
  @IsNotEmpty()
  @IsString()
  @Transform(({ value }) => normalizeIranianPhone(value))
  @Matches(/^\+[1-9]\d{1,14}$/, {
    message: 'Phone number must be in international format (e.g., +1234567890)',
  })
  @MaxLength(16)
  phone: string;

  @ApiProperty({
    description: '6-digit OTP code',
    example: '123456',
  })
  @IsNotEmpty()
  @IsString()
  @Transform(({ value }) => normalizeOtp(value))
  @Matches(/^\d{6}$/, {
    message: 'OTP must be a 6-digit number',
  })
  otp: string;
}

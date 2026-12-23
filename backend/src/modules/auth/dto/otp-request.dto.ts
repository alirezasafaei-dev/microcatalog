// path: backend/src/modules/auth/dto/otp-request.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength, IsBoolean, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';
import { normalizeIranianPhone } from './normalize-phone';

export class OtpRequestDto {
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

  @IsOptional()
  @IsBoolean()
  @Transform(({ obj }) => (obj as Record<string, unknown>).register)
  register?: boolean;

  @IsOptional()
  @IsBoolean()
  @Transform(({ obj }) => (obj as Record<string, unknown>).acceptedTerms)
  acceptedTerms?: boolean;
}

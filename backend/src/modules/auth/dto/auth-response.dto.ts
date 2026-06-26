import { ApiProperty } from '@nestjs/swagger';

export class OtpRequestResponseDto {
  @ApiProperty({ example: '2026-06-26T12:05:00.000Z' })
  expiresAt!: Date;

  @ApiProperty({ example: 60 })
  cooldownSeconds!: number;
}

export class MerchantProfileDto {
  @ApiProperty({ example: '4f8f4e7e-9b2e-4b9c-91ef-5b6f2dd9d6ef' })
  id!: string;

  @ApiProperty({ example: '+15551234567' })
  phone!: string;

  @ApiProperty({ example: 'Demo Seller' })
  displayName!: string;

  @ApiProperty({ example: 'demo-seller' })
  slug!: string;

  @ApiProperty({ example: 'active' })
  status!: string;
}

export class SessionProfileDto {
  @ApiProperty({ example: '4f8f4e7e-9b2e-4b9c-91ef-5b6f2dd9d6ef' })
  id!: string;
}

export class AuthSessionResponseDto {
  @ApiProperty({ example: 'session-token-value' })
  token!: string;

  @ApiProperty({ example: '2026-07-26T12:00:00.000Z' })
  expiresAt!: Date;

  @ApiProperty({ type: MerchantProfileDto })
  merchant!: MerchantProfileDto;
}

export class CurrentSessionResponseDto {
  @ApiProperty({ type: MerchantProfileDto })
  merchant!: MerchantProfileDto;
}

export class MeResponseDto {
  @ApiProperty({ type: MerchantProfileDto })
  merchant!: MerchantProfileDto;

  @ApiProperty({ type: SessionProfileDto })
  session!: SessionProfileDto;
}

export class LogoutResponseDto {
  @ApiProperty({ example: true })
  revoked!: true;
}

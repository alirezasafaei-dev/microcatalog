// path: backend/src/modules/auth/dto/session-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class MerchantInfoDto {
  @ApiProperty({ description: 'Merchant ID' })
  id: string;

  @ApiProperty({ description: 'Merchant phone number' })
  phone: string;

  @ApiProperty({ description: 'Merchant display name' })
  displayName: string;

  @ApiProperty({ description: 'Merchant slug' })
  slug: string;

  @ApiProperty({ description: 'Merchant bio', required: false })
  bio?: string;

  @ApiProperty({ description: 'Merchant status' })
  status: string;

  @ApiProperty({ description: 'Account creation timestamp' })
  createdAt: string;
}

export class SessionResponseDto {
  @ApiProperty({ description: 'Session token' })
  token: string;

  @ApiProperty({ description: 'Session expiration timestamp' })
  expiresAt: string;

  @ApiProperty({ description: 'Merchant information' })
  merchant: MerchantInfoDto;
}

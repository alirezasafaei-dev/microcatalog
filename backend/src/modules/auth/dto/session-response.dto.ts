import { ApiProperty } from '@nestjs/swagger';

export class UserInfoDto {
  @ApiProperty({ description: 'User ID' })
  id: string;

  @ApiProperty({ description: 'User phone number' })
  phone: string;

  @ApiProperty({ description: 'User display name', required: false })
  displayName?: string;

  @ApiProperty({ description: 'Platform role (none, super_admin, support)' })
  platformRole: string;
}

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

  @ApiProperty({ description: 'Whether merchant completed onboarding wizard' })
  onboardingCompleted: boolean;
}

export class MembershipInfoDto {
  @ApiProperty({ description: 'Membership role (owner, editor, viewer)' })
  role: string;
}

export class SessionResponseDto {
  @ApiProperty({ description: 'Session token' })
  token: string;

  @ApiProperty({ description: 'Session expiration timestamp' })
  expiresAt: string;

  @ApiProperty({ description: 'Authenticated user' })
  user: UserInfoDto;

  @ApiProperty({ description: 'Active merchant (tenant)' })
  merchant: MerchantInfoDto;

  @ApiProperty({ description: 'User membership in active merchant' })
  membership: MembershipInfoDto;
}
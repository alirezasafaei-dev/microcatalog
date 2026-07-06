import { ApiProperty } from '@nestjs/swagger';

export class MerchantProfileResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  phone: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ required: false })
  bio?: string;

  @ApiProperty({ description: 'Membership role in this merchant (owner, editor, viewer)' })
  membershipRole: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}

export class MerchantSettingsResponseDto {
  @ApiProperty()
  merchantId: string;

  @ApiProperty()
  theme: string;

  @ApiProperty({ required: false })
  contactPhone?: string;

  @ApiProperty({ required: false })
  contactWhatsapp?: string;

  @ApiProperty({ required: false })
  address?: string;

  @ApiProperty({ required: false })
  locationLat?: string;

  @ApiProperty({ required: false })
  locationLng?: string;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}

export class MerchantUpdateResponseDto {
  @ApiProperty()
  updatedAt: string;
}

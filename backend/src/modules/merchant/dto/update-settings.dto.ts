import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength, IsLatitude, IsLongitude } from 'class-validator';

export class UpdateSettingsDto {
  @ApiProperty({ description: 'Theme name', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  theme?: string;

  @ApiProperty({ description: 'Contact phone number', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contactPhone?: string;

  @ApiProperty({ description: 'Contact WhatsApp number', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  contactWhatsapp?: string;

  @ApiProperty({ description: 'Business address', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiProperty({ description: 'Location latitude', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  locationLat?: string;

  @ApiProperty({ description: 'Location longitude', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  locationLng?: string;
}

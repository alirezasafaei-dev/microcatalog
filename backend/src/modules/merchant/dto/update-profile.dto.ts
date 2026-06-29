import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, Matches, MaxLength, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiProperty({ description: 'Display name', required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName?: string;

  @ApiProperty({ description: 'URL-friendly slug', required: false })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  @MaxLength(120)
  slug?: string;

  @ApiProperty({ description: 'Merchant bio', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

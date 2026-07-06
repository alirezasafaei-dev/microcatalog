import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CompleteOnboardingDto {
  @ApiProperty({ description: 'Store display name' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  displayName!: string;

  @ApiProperty({ description: 'Store URL slug' })
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  @MaxLength(120)
  slug!: string;

  @ApiProperty({ description: 'Short store bio', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}
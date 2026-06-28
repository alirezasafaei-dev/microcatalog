// path: backend/src/modules/media/dto/media-upload.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, IsInt, Min } from 'class-validator';

export class MediaUploadDto {
  @ApiProperty({
    description: 'Alternative text for the media (for accessibility)',
    example: 'نمای جلویی محصول',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  alt?: string;

  @ApiProperty({
    description: 'Sort order for this media item',
    example: 1,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

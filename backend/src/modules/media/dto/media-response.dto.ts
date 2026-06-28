// path: backend/src/modules/media/dto/media-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class MediaResponseDto {
  @ApiProperty({
    description: 'Media object ID',
    example: 'med_001',
  })
  id: string;

  @ApiProperty({
    description: 'Product ID this media belongs to',
    example: 'prd_001',
  })
  productId: string;

  @ApiProperty({
    description: 'Media status',
    example: 'ready',
    enum: ['pending', 'ready', 'failed', 'deleted'],
  })
  status: string;

  @ApiProperty({
    description: 'Media type',
    example: 'image',
  })
  type: string;

  @ApiProperty({
    description: 'MIME type of the file',
    example: 'image/webp',
  })
  mimeType: string;

  @ApiProperty({
    description: 'File size in bytes',
    example: 245120,
  })
  sizeBytes: number;

  @ApiProperty({
    description: 'Public URL to access the media',
    example: 'https://example.com/uploads/products/prd_001/1.webp',
  })
  url: string;

  @ApiProperty({
    description: 'Alternative text for accessibility',
    example: 'نمای جلو',
    required: false,
  })
  alt?: string;

  @ApiProperty({
    description: 'Sort order for this media item',
    example: 1,
  })
  sortOrder: number;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2026-04-26T10:30:00Z',
  })
  createdAt: string;
}

export class MediaUploadResponseDto {
  @ApiProperty({
    description: 'Media object ID',
    example: 'med_001',
  })
  id: string;

  @ApiProperty({
    description: 'Product ID this media belongs to',
    example: 'prd_001',
  })
  productId: string;

  @ApiProperty({
    description: 'Media status',
    example: 'ready',
    enum: ['pending', 'ready', 'failed', 'deleted'],
  })
  status: string;

  @ApiProperty({
    description: 'Media type',
    example: 'image',
  })
  type: string;

  @ApiProperty({
    description: 'MIME type of the file',
    example: 'image/webp',
  })
  mimeType: string;

  @ApiProperty({
    description: 'File size in bytes',
    example: 245120,
  })
  sizeBytes: number;

  @ApiProperty({
    description: 'Public URL to access the media',
    example: 'https://example.com/uploads/products/prd_001/1.webp',
  })
  url: string;

  @ApiProperty({
    description: 'Alternative text for accessibility',
    example: 'نمای جلو',
    required: false,
  })
  alt?: string;

  @ApiProperty({
    description: 'Sort order for this media item',
    example: 1,
  })
  sortOrder: number;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2026-04-26T10:30:00Z',
  })
  createdAt: string;
}

export class MediaReorderResponseDto {
  @ApiProperty({
    description: 'Whether the reorder was successful',
    example: true,
  })
  updated: boolean;
}

export class MediaDeleteResponseDto {
  @ApiProperty({
    description: 'Whether the deletion was successful',
    example: true,
  })
  deleted: boolean;
}

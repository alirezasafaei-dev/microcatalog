// path: backend/src/modules/media/dto/media-reorder.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsString, IsInt, Min, ArrayMinSize } from 'class-validator';

export class MediaReorderItemDto {
  @ApiProperty({
    description: 'Media item ID',
    example: 'med_001',
  })
  @IsString()
  @IsNotEmpty()
  id: string;

  @ApiProperty({
    description: 'New sort order for this media item',
    example: 1,
  })
  @IsInt()
  @Min(0)
  sortOrder: number;
}

export class MediaReorderDto {
  @ApiProperty({
    description: 'Array of media items with their new sort orders',
    type: [MediaReorderItemDto],
    example: [
      { id: 'med_001', sortOrder: 1 },
      { id: 'med_002', sortOrder: 2 },
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  items: MediaReorderItemDto[];
}

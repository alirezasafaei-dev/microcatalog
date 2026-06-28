// path: backend/src/modules/category/dto/category-list-query.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min, Max, IsOptional, IsString, IsIn } from 'class-validator';

export class CategoryListQueryDto {
  @ApiProperty({ minimum: 1, default: 1, required: false, description: 'Page number' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiProperty({
    minimum: 1,
    maximum: 100,
    default: 20,
    required: false,
    description: 'Items per page',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  pageSize?: number = 20;

  @ApiProperty({
    example: 'sortOrder:asc',
    required: false,
    description: 'Sort field and direction (field:dir)',
  })
  @IsString()
  @IsOptional()
  sort?: string;

  @ApiProperty({
    enum: ['active', 'inactive'],
    required: false,
    description: 'Filter by status (admin only)',
  })
  @IsString()
  @IsIn(['active', 'inactive'])
  @IsOptional()
  status?: string;
}

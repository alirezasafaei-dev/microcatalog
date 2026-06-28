// path: backend/src/modules/category/dto/update-category.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, IsInt, Min, Max, Matches } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateCategoryDto {
  @ApiProperty({ example: 'لپ تاپ و نوت‌بوک', required: false, description: 'Category name' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({
    example: 'laptop',
    required: false,
    description: 'Category slug (URL-friendly identifier)',
  })
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  @IsOptional()
  slug?: string;

  @ApiProperty({ example: 30, required: false, description: 'Sort order for display' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9999)
  @IsOptional()
  sortOrder?: number;

  @ApiProperty({ example: true, required: false, description: 'Whether the category is active' })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

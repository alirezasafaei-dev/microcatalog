// path: backend/src/modules/category/dto/create-category.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, IsInt, Min, Max, Matches } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCategoryDto {
  @ApiProperty({ example: 'لپ تاپ', description: 'Category name' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'laptop', description: 'Category slug (URL-friendly identifier)' })
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  slug: string;

  @ApiProperty({ example: 20, required: false, description: 'Sort order for display' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9999)
  @IsOptional()
  sortOrder?: number = 0;

  @ApiProperty({ example: true, required: false, description: 'Whether the category is active' })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;
}

// path: backend/src/modules/category/dto/category-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';

export class CategoryResponseDto {
  @ApiProperty({ example: 'cat_001', description: 'Category ID' })
  id: string;

  @ApiProperty({ example: 'موبایل', description: 'Category name' })
  name: string;

  @ApiProperty({ example: 'mobile', description: 'Category slug' })
  slug: string;

  @ApiProperty({ example: 10, description: 'Sort order' })
  sortOrder: number;

  @ApiProperty({ example: true, description: 'Whether the category is active' })
  isActive: boolean;

  @ApiProperty({
    example: 5,
    description: 'Number of published products in this category',
    required: false,
  })
  productCount?: number;

  @ApiProperty({ example: '2026-04-26T10:30:00Z', description: 'Creation timestamp' })
  createdAt: string;

  @ApiProperty({ example: '2026-04-26T10:30:00Z', description: 'Last update timestamp' })
  updatedAt: string;
}

export class CategoryListResponseDto {
  @ApiProperty({ type: [CategoryResponseDto] })
  data: CategoryResponseDto[];

  @ApiProperty({
    example: {
      page: 1,
      pageSize: 20,
      total: 1,
      totalPages: 1,
    },
  })
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

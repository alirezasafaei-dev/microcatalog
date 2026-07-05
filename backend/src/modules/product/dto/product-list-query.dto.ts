import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min, Max, IsEnum, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export enum ProductSortField {
  CREATED_AT = 'createdAt',
  UPDATED_AT = 'updatedAt',
  PRICE_AMOUNT = 'priceAmount',
}

export enum ProductSortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

export class ProductListQueryDto {
  @ApiProperty({ minimum: 1, default: 1, required: false })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiProperty({ minimum: 1, maximum: 100, default: 10, required: false })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number = 10;

  @ApiProperty({
    description: 'Filter by product status',
    enum: ['draft', 'published', 'archived'],
    required: false,
  })
  @IsOptional()
  @IsString()
  @IsEnum(['draft', 'published', 'archived'])
  status?: string;

  @ApiProperty({ description: 'Filter by category ID', required: false })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiProperty({ description: 'Search in title and slug', required: false })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiProperty({ description: 'Sort field', enum: ProductSortField, required: false })
  @IsOptional()
  @IsString()
  @IsEnum(ProductSortField)
  sort?: string;

  @ApiProperty({ description: 'Sort order', enum: ProductSortOrder, required: false })
  @IsOptional()
  @IsString()
  @IsEnum(ProductSortOrder)
  order?: string = ProductSortOrder.DESC;
}

export class PublicProductListQueryDto {
  @ApiProperty({ minimum: 1, default: 1, required: false })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @ApiProperty({ minimum: 1, maximum: 100, default: 10, required: false })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number = 10;

  @ApiProperty({ description: 'Filter by category ID', required: false })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiProperty({ description: 'Filter by merchant ID', required: false })
  @IsOptional()
  @IsUUID()
  merchantId?: string;

  @ApiProperty({ description: 'Search in title and slug', required: false })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiProperty({ description: 'Sort field', enum: ['createdAt', 'priceAmount'], required: false })
  @IsOptional()
  @IsString()
  @IsEnum(['createdAt', 'priceAmount'])
  sort?: string;

  @ApiProperty({ description: 'Sort order', enum: ProductSortOrder, required: false })
  @IsOptional()
  @IsString()
  @IsEnum(ProductSortOrder)
  order?: string = ProductSortOrder.DESC;
}

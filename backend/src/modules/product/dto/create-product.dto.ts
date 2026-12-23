import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  Min,
  Max,
  MinLength,
  Matches,
  MaxLength,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ProductAttributeDto {
  @ApiProperty({ description: 'Machine-friendly key for the attribute' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-z0-9_]+$/, {
    message: 'Key must contain only lowercase letters, numbers, and underscores',
  })
  key: string;

  @ApiProperty({ description: 'Human-readable label for the attribute' })
  @IsNotEmpty()
  @IsString()
  label: string;

  @ApiProperty({ description: 'Value of the attribute' })
  @IsNotEmpty()
  @IsString()
  value: string;
}

export class ProductSeoDto {
  @ApiProperty({ description: 'SEO meta title', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  metaTitle?: string;

  @ApiProperty({ description: 'SEO meta description', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  metaDescription?: string;
}

export class CreateProductDto {
  @ApiProperty({ description: 'Product title', example: 'iPhone 13 128GB' })
  @IsNotEmpty()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title: string;

  @ApiProperty({ description: 'URL-friendly slug', example: 'iphone-13-128' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  @MaxLength(180)
  slug: string;

  @ApiProperty({ description: 'Short product summary', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  summary?: string;

  @ApiProperty({ description: 'Full product description', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Category ID', required: false })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiProperty({
    description: 'Unit price in Iranian rials',
    example: 325000000,
  })
  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @Max(999999999999999)
  priceAmount: number;

  @ApiProperty({ description: 'Price currency (MVP: only IRR supported)', example: 'IRR' })
  @IsNotEmpty()
  @IsString()
  @Matches(/^IRR$/, { message: 'Only IRR currency is supported in MVP' })
  priceCurrency: string;

  @ApiProperty({
    description: 'Availability status',
    enum: ['in_stock', 'out_of_stock', 'preorder'],
    required: false,
  })
  @IsOptional()
  @IsString()
  @Matches(/^(in_stock|out_of_stock|preorder)$/)
  availabilityStatus?: 'in_stock' | 'out_of_stock' | 'preorder';

  @ApiProperty({ description: 'Product attributes', type: [ProductAttributeDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductAttributeDto)
  attributes?: ProductAttributeDto[];

  @ApiProperty({ description: 'SEO metadata', type: ProductSeoDto, required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProductSeoDto)
  seo?: ProductSeoDto;
}

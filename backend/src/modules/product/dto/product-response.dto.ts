import { ApiProperty } from '@nestjs/swagger';

export class ProductAttributeResponseDto {
  @ApiProperty()
  key: string;

  @ApiProperty()
  label: string;

  @ApiProperty()
  value: string;
}

export class ProductSeoResponseDto {
  @ApiProperty({ required: false })
  metaTitle?: string;

  @ApiProperty({ required: false })
  metaDescription?: string;
}

export class ProductCategoryResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  slug?: string;
}

export class ProductMediaResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  type: string;

  @ApiProperty()
  url: string;

  @ApiProperty({ required: false })
  alt?: string;

  @ApiProperty({ required: false })
  sortOrder?: number;
}

export class ProductResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ required: false })
  merchantSlug?: string;

  @ApiProperty({ required: false })
  summary?: string;

  @ApiProperty({ required: false })
  description?: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  priceAmount: number;

  @ApiProperty()
  priceCurrency: string;

  @ApiProperty({ required: false })
  availabilityStatus?: string;

  @ApiProperty({ required: false })
  categoryId?: string;

  @ApiProperty({ required: false })
  category?: ProductCategoryResponseDto;

  @ApiProperty({ type: [ProductAttributeResponseDto], required: false })
  attributes?: ProductAttributeResponseDto[];

  @ApiProperty({ type: ProductSeoResponseDto, required: false })
  seo?: ProductSeoResponseDto;

  @ApiProperty({ type: [ProductMediaResponseDto], required: false })
  media?: ProductMediaResponseDto[];

  @ApiProperty({ required: false })
  mediaCount?: number;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;

  @ApiProperty({ required: false })
  publishedAt?: string;

  @ApiProperty({ required: false })
  archivedAt?: string;

  @ApiProperty({ required: false })
  viewCount?: number;
}

export class ProductListResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ required: false })
  merchantSlug?: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ required: false })
  summary?: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  priceAmount: number;

  @ApiProperty()
  priceCurrency: string;

  @ApiProperty({ required: false })
  availabilityStatus?: string;

  @ApiProperty({ required: false })
  category?: ProductCategoryResponseDto;

  @ApiProperty({ type: [ProductMediaResponseDto], required: false })
  media?: ProductMediaResponseDto[];

  @ApiProperty({ required: false })
  mediaCount?: number;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;

  @ApiProperty({ required: false })
  viewCount?: number;
}

export class ProductPublishResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  publishedAt: string;
}

export class ProductArchiveResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  status: string;

  @ApiProperty()
  updatedAt: string;
}

export class ProductUpdateResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  updatedAt: string;
}

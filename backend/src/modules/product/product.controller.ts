import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ProductService } from './product.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { BulkActionDto, BulkActionResultDto } from './dto/bulk-action.dto';
import { ProductListQueryDto, PublicProductListQueryDto } from './dto/product-list-query.dto';
import {
  ProductResponseDto,
  ProductListResponseDto,
  ProductPublishResponseDto,
  ProductArchiveResponseDto,
  ProductUpdateResponseDto,
} from './dto/product-response.dto';
import { ApiPaginatedResponse } from '../../shared/decorators/api-paginated-response.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { MerchantMemberGuard } from '../auth/guards/merchant-member.guard';

@ApiTags('Admin Products')
@ApiBearerAuth()
@Controller('admin/products')
@UseGuards(AuthGuard, MerchantMemberGuard)
export class AdminProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  @ApiOperation({ summary: 'List all products (admin)' })
  @ApiPaginatedResponse(ProductListResponseDto)
  async findAll(@Query() query: ProductListQueryDto, @Req() req: Request) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    return this.productService.findAll(merchantId, query);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new product (admin)' })
  @ApiResponse({ type: ProductResponseDto })
  async create(@Body() createProductDto: CreateProductDto, @Req() req: Request) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    return this.productService.create(merchantId, createProductDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID (admin)' })
  @ApiResponse({ type: ProductResponseDto })
  async findOne(@Param('id') id: string, @Req() req: Request) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    return this.productService.findOne(merchantId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update product (admin)' })
  @ApiResponse({ type: ProductUpdateResponseDto })
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
    @Req() req: Request,
  ) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    return this.productService.update(merchantId, id, updateProductDto);
  }

  @Post(':id/publish')
  @ApiOperation({ summary: 'Publish product (admin)' })
  @ApiResponse({ type: ProductPublishResponseDto })
  async publish(@Param('id') id: string, @Req() req: Request) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    return this.productService.publish(merchantId, id);
  }

  @Post(':id/archive')
  @ApiOperation({ summary: 'Archive product (admin)' })
  @ApiResponse({ type: ProductArchiveResponseDto })
  async archive(@Param('id') id: string, @Req() req: Request) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    return this.productService.archive(merchantId, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete product (admin)' })
  async delete(@Param('id') id: string, @Req() req: Request) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    await this.productService.deleteProduct(merchantId, id);
  }

  @Post('bulk')
  @ApiOperation({ summary: 'Bulk action on products (publish/archive/delete)' })
  @ApiResponse({ type: BulkActionResultDto })
  async bulkAction(@Body() dto: BulkActionDto, @Req() req: Request): Promise<BulkActionResultDto> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    return this.productService.bulkAction(merchantId, dto);
  }
}

@ApiTags('Public Products')
@Controller('public/products')
export class PublicProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  @ApiOperation({ summary: 'List published products (public)' })
  @ApiPaginatedResponse(ProductListResponseDto)
  async findAll(@Query() query: PublicProductListQueryDto) {
    return this.productService.findPublic(query);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get product by slug (public)' })
  @ApiResponse({ type: ProductResponseDto })
  async findBySlug(@Param('slug') slug: string) {
    return this.productService.findBySlugPublic(slug);
  }

}

@ApiTags('Public Store Products')
@Controller('public/stores')
export class PublicStoreProductController {
  constructor(private readonly productService: ProductService) {}

  @Get(':merchantSlug/products/:slug')
  @ApiOperation({ summary: 'Get a published product in its store' })
  async findByStoreAndSlug(
    @Param('merchantSlug') merchantSlug: string,
    @Param('slug') slug: string,
  ) {
    return this.productService.findBySlugPublic(slug, merchantSlug);
  }
}

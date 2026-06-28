// path: backend/src/modules/category/category.controller.ts
import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  HttpStatus,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { CategoryService } from './category.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryListQueryDto } from './dto/category-list-query.dto';
import { CategoryResponseDto } from './dto/category-response.dto';
import { BaseResponseDto } from '../../shared/dto/base-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';

@ApiTags('Categories')
@Controller('')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  // ==================== PUBLIC ENDPOINTS ====================

  @Get('public/categories')
  @ApiOperation({ summary: 'List active categories (public)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns list of active categories sorted by sortOrder',
  })
  async listPublicCategories(
    @Query('merchantSlug') merchantSlug?: string,
  ): Promise<BaseResponseDto<CategoryResponseDto[]>> {
    // For MVP, if no merchantSlug provided, use a default or first merchant
    // In production, this would come from subdomain or routing
    const db = this.categoryService['databaseService'].getDb();
    const { merchants } = await import('../../shared/database/schema');
    const { eq } = await import('drizzle-orm');

    let merchantId = merchantSlug;

    if (!merchantId) {
      // Get first active merchant as default for MVP
      const merchantList = await db
        .select()
        .from(merchants)
        .where(eq(merchants.status, 'active'))
        .limit(1);

      if (merchantList.length > 0) {
        merchantId = merchantList[0].id;
      } else {
        // Return empty list if no merchants exist
        return new BaseResponseDto([]);
      }
    } else {
      // Look up merchant by slug
      const merchantList = await db
        .select()
        .from(merchants)
        .where(eq(merchants.slug, merchantSlug as string))
        .limit(1);

      if (merchantList.length === 0) {
        return new BaseResponseDto([]);
      }
      merchantId = merchantList[0].id;
    }

    const categories = await this.categoryService.listActiveCategories(merchantId);
    return new BaseResponseDto(categories);
  }

  // ==================== ADMIN ENDPOINTS ====================

  @Get('admin/categories')
  @UseGuards(AuthGuard, AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all categories (admin)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns paginated list of all categories',
  })
  @ApiQuery({ type: CategoryListQueryDto })
  async listAdminCategories(
    @Query() query: CategoryListQueryDto,
    @Req() req: Request,
  ): Promise<BaseResponseDto<CategoryResponseDto[]>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const result = await this.categoryService.listCategories(
      merchantId,
      query.page,
      query.pageSize,
      query.sort,
      query.status,
    );
    return new BaseResponseDto(result.data, result.meta);
  }

  @Post('admin/categories')
  @UseGuards(AuthGuard, AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create new category (admin)' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Category created successfully',
  })
  async createCategory(
    @Body() createCategoryDto: CreateCategoryDto,
    @Req() req: Request,
  ): Promise<BaseResponseDto<CategoryResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const category = await this.categoryService.createCategory(merchantId, createCategoryDto);
    return new BaseResponseDto(category);
  }

  @Patch('admin/categories/:id')
  @UseGuards(AuthGuard, AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update category (admin)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Category updated successfully',
  })
  @ApiParam({ name: 'id', description: 'Category ID' })
  async updateCategory(
    @Param('id') id: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
    @Req() req: Request,
  ): Promise<BaseResponseDto<CategoryResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const category = await this.categoryService.updateCategory(id, merchantId, updateCategoryDto);
    return new BaseResponseDto(category);
  }

  @Get('admin/categories/:id')
  @UseGuards(AuthGuard, AdminGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get category by ID (admin)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Category retrieved successfully',
  })
  @ApiParam({ name: 'id', description: 'Category ID' })
  async getCategory(
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<BaseResponseDto<CategoryResponseDto>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    const category = await this.categoryService.getCategoryById(id, merchantId);
    return new BaseResponseDto(category);
  }
}

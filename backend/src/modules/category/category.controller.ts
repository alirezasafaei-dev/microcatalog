// path: backend/src/modules/category/category.controller.ts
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
import { MerchantMemberGuard } from '../auth/guards/merchant-member.guard';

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
    const merchantId = await this.categoryService.resolveMerchantId(merchantSlug);

    if (!merchantId) {
      return new BaseResponseDto([]);
    }

    const categories = await this.categoryService.listActiveCategories(merchantId);
    return new BaseResponseDto(categories);
  }

  @Get('public/categories/:slug')
  @ApiOperation({ summary: 'Get category by slug (public)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns category with product count',
  })
  async getPublicCategoryBySlug(
    @Param('slug') slug: string,
    @Query('merchantSlug') merchantSlug?: string,
  ): Promise<BaseResponseDto<CategoryResponseDto | null>> {
    const merchantId = await this.categoryService.resolveMerchantId(merchantSlug);
    if (!merchantId) {
      return new BaseResponseDto(null);
    }
    const category = await this.categoryService.getCategoryBySlug(slug, merchantId);
    return new BaseResponseDto(category);
  }

  // ==================== ADMIN ENDPOINTS ====================

  @Get('admin/categories')
  @UseGuards(AuthGuard, MerchantMemberGuard)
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
  @UseGuards(AuthGuard, MerchantMemberGuard)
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
  @UseGuards(AuthGuard, MerchantMemberGuard)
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
  @UseGuards(AuthGuard, MerchantMemberGuard)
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

  @Delete('admin/categories/:id')
  @UseGuards(AuthGuard, MerchantMemberGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete category (admin)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Category deleted successfully',
  })
  @ApiParam({ name: 'id', description: 'Category ID' })
  async deleteCategory(
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<BaseResponseDto<null>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchantId = (req as any).merchantId;
    await this.categoryService.deleteCategory(id, merchantId);
    return new BaseResponseDto(null);
  }
}

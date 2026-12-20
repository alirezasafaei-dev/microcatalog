// path: backend/src/modules/category/category.service.ts
import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { eq, desc, asc, and, count, sql } from 'drizzle-orm';
import { DatabaseService } from '../../shared/database/database.service';
import { categories, products } from '../../shared/database/schema/catalog.schema';
import { merchants } from '../../shared/database/schema/merchants.schema';
import { excludesLogin, publicMerchant } from '../merchant/public-merchant';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoryResponseDto } from './dto/category-response.dto';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { AuditService, AuditEventType, EntityType } from '../../shared/services/audit.service';

@Injectable()
export class CategoryService {
  private readonly logger = new Logger(CategoryService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  private mapToResponseDto(category: any): CategoryResponseDto {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      sortOrder: category.sortOrder,
      isActive: category.status === 'active',
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    };
  }

  private mapStatusToEnum(isActive: boolean): 'active' | 'inactive' {
    return isActive ? 'active' : 'inactive';
  }

  async resolveMerchantId(merchantSlug?: string): Promise<string | null> {
    const matches = await this.databaseService
      .getDb()
      .select({ id: merchants.id })
      .from(merchants)
      .where(and(publicMerchant(), merchantSlug ? eq(merchants.slug, merchantSlug) : undefined))
      .limit(2);

    // An unscoped legacy URL is safe only when it has a single possible store.
    return matches.length === 1 ? matches[0].id : null;
  }

  async listCategories(
    merchantId: string,
    page: number = 1,
    pageSize: number = 20,
    sort?: string,
    statusFilter?: string,
  ): Promise<{ data: CategoryResponseDto[]; meta: any }> {
    const db = this.databaseService.getDb();
    const offset = (page - 1) * pageSize;

    // Build base query conditions
    const conditions = [eq(categories.merchantId, merchantId)];

    // Add status filter if provided (admin only)
    if (statusFilter) {
      conditions.push(eq(categories.status, statusFilter as 'active' | 'inactive'));
    }

    // Parse sort parameter
    let orderBy;
    if (sort) {
      const [field, direction] = sort.split(':');
      const sortField = field === 'sortOrder' ? categories.sortOrder : categories.createdAt;
      orderBy = direction === 'desc' ? desc(sortField) : asc(sortField);
    } else {
      // Default sort: sortOrder asc, then createdAt desc
      orderBy = asc(categories.sortOrder);
    }

    // Get total count
    const totalCountResult = await db
      .select({ count: count() })
      .from(categories)
      .where(and(...conditions));

    const total = totalCountResult[0]?.count || 0;
    const totalPages = Math.ceil(total / pageSize);

    // Get paginated results
    const categoryList = await db
      .select()
      .from(categories)
      .where(and(...conditions))
      .orderBy(orderBy)
      .limit(pageSize)
      .offset(offset);

    const data = categoryList.map((cat) => this.mapToResponseDto(cat));

    return {
      data,
      meta: {
        page,
        pageSize,
        total,
        totalPages,
      },
    };
  }

  async listActiveCategories(merchantId: string): Promise<CategoryResponseDto[]> {
    const db = this.databaseService.getDb();

    const categoryList = await db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        sortOrder: categories.sortOrder,
        status: categories.status,
        createdAt: categories.createdAt,
        updatedAt: categories.updatedAt,
        productCount: count(products.id),
      })
      .from(categories)
      .innerJoin(
        merchants,
        and(
          eq(merchants.id, categories.merchantId),
          publicMerchant(),
          excludesLogin(categories.name),
          excludesLogin(categories.slug),
        ),
      )
      .leftJoin(
        products,
        and(
          eq(products.categoryId, categories.id),
          eq(products.merchantId, merchantId),
          eq(products.status, 'published'),
          excludesLogin(products.slug),
        ),
      )
      .where(and(eq(categories.merchantId, merchantId), eq(categories.status, 'active')))
      .groupBy(categories.id)
      .orderBy(asc(categories.sortOrder));

    return categoryList.map((cat) => ({
      ...this.mapToResponseDto(cat),
      productCount: cat.productCount,
    }));
  }

  async getCategoryById(id: string, merchantId: string): Promise<CategoryResponseDto> {
    const db = this.databaseService.getDb();

    const category = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.merchantId, merchantId)))
      .limit(1);

    if (!category || category.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Category not found',
      });
    }

    return this.mapToResponseDto(category[0]);
  }

  async getCategoryBySlug(slug: string, merchantId: string): Promise<CategoryResponseDto | null> {
    const db = this.databaseService.getDb();

    const categoryList = await db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        sortOrder: categories.sortOrder,
        status: categories.status,
        createdAt: categories.createdAt,
        updatedAt: categories.updatedAt,
        productCount: count(products.id),
      })
      .from(categories)
      .innerJoin(
        merchants,
        and(
          eq(merchants.id, categories.merchantId),
          publicMerchant(),
          excludesLogin(categories.name),
          excludesLogin(categories.slug),
        ),
      )
      .leftJoin(
        products,
        and(
          eq(products.categoryId, categories.id),
          eq(products.merchantId, merchantId),
          eq(products.status, 'published'),
          excludesLogin(products.slug),
        ),
      )
      .where(
        and(
          eq(categories.slug, slug),
          eq(categories.merchantId, merchantId),
          eq(categories.status, 'active'),
        ),
      )
      .groupBy(categories.id)
      .limit(1);

    if (!categoryList || categoryList.length === 0) {
      return null;
    }

    const cat = categoryList[0];
    return {
      ...this.mapToResponseDto(cat),
      productCount: cat.productCount,
    };
  }

  async createCategory(
    merchantId: string,
    createCategoryDto: CreateCategoryDto,
  ): Promise<CategoryResponseDto> {
    const db = this.databaseService.getDb();

    // Check for duplicate slug within the same merchant
    const existingCategory = await db
      .select()
      .from(categories)
      .where(
        and(eq(categories.merchantId, merchantId), eq(categories.slug, createCategoryDto.slug)),
      )
      .limit(1);

    if (existingCategory && existingCategory.length > 0) {
      throw new ConflictException({
        code: ErrorCode.CONFLICT,
        message: 'Category with this slug already exists',
        details: { field: 'slug' },
      });
    }

    // Insert new category
    const newCategory = await db
      .insert(categories)
      .values({
        merchantId,
        name: createCategoryDto.name,
        slug: createCategoryDto.slug,
        sortOrder: createCategoryDto.sortOrder ?? 0,
        status: (createCategoryDto.isActive ?? true) ? 'active' : 'inactive',
      })
      .returning();

    this.logger.log(`Created category ${newCategory[0].id} for merchant ${merchantId}`);

    // Audit event
    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.CATEGORY_CREATED,
      entityType: EntityType.CATEGORY,
      entityId: newCategory[0].id,
      payload: {
        name: createCategoryDto.name,
        slug: createCategoryDto.slug,
      },
    });

    return this.mapToResponseDto(newCategory[0]);
  }

  async updateCategory(
    id: string,
    merchantId: string,
    updateCategoryDto: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    const db = this.databaseService.getDb();

    // Check if category exists
    const existingCategory = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.merchantId, merchantId)))
      .limit(1);

    if (!existingCategory || existingCategory.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Category not found',
      });
    }

    // Check for duplicate slug if slug is being changed
    if (updateCategoryDto.slug && updateCategoryDto.slug !== existingCategory[0].slug) {
      const duplicateSlug = await db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.merchantId, merchantId),
            eq(categories.slug, updateCategoryDto.slug),
            sql`${categories.id} != ${id}`,
          ),
        )
        .limit(1);

      if (duplicateSlug && duplicateSlug.length > 0) {
        throw new ConflictException({
          code: ErrorCode.CONFLICT,
          message: 'Category with this slug already exists',
          details: { field: 'slug' },
        });
      }
    }

    // Build update object
    const updateData: any = {
      updatedAt: new Date(),
    };

    if (updateCategoryDto.name !== undefined) {
      updateData.name = updateCategoryDto.name;
    }
    if (updateCategoryDto.slug !== undefined) {
      updateData.slug = updateCategoryDto.slug;
    }
    if (updateCategoryDto.sortOrder !== undefined) {
      updateData.sortOrder = updateCategoryDto.sortOrder;
    }
    if (updateCategoryDto.isActive !== undefined) {
      updateData.status = this.mapStatusToEnum(updateCategoryDto.isActive);
    }

    // Update category
    const updatedCategory = await db
      .update(categories)
      .set(updateData)
      .where(and(eq(categories.id, id), eq(categories.merchantId, merchantId)))
      .returning();

    this.logger.log(`Updated category ${id} for merchant ${merchantId}`);

    // Audit event
    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.CATEGORY_UPDATED,
      entityType: EntityType.CATEGORY,
      entityId: id,
      payload: updateCategoryDto as Record<string, unknown>,
    });

    return this.mapToResponseDto(updatedCategory[0]);
  }

  async deleteCategory(id: string, merchantId: string): Promise<void> {
    const db = this.databaseService.getDb();

    // Check if category exists
    const existingCategory = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.merchantId, merchantId)))
      .limit(1);

    if (!existingCategory || existingCategory.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Category not found',
      });
    }

    // Soft delete by setting status to inactive
    await db
      .update(categories)
      .set({
        status: 'inactive',
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, id), eq(categories.merchantId, merchantId)));

    this.logger.log(`Soft deleted category ${id} for merchant ${merchantId}`);
  }
}

import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq, and, desc, asc, sql, count, like, or, inArray } from 'drizzle-orm';
import { DatabaseService } from '../../shared/database/database.service';
import {
  products,
  productStatusHistory,
  categories,
  productMedia,
  mediaObjects,
} from '../../shared/database/schema';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductListQueryDto, PublicProductListQueryDto } from './dto/product-list-query.dto';
import {
  ProductResponseDto,
  ProductListResponseDto,
  ProductPublishResponseDto,
  ProductArchiveResponseDto,
  ProductUpdateResponseDto,
} from './dto/product-response.dto';
import { PaginationMetaDto } from '../../shared/dto/pagination.dto';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { AuditService, AuditEventType, EntityType } from '../../shared/services/audit.service';
import { BillingService } from '../billing/billing.service';

@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);
  private readonly baseUrl: string;

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly auditService: AuditService,
    private readonly billingService: BillingService,
    private readonly configService: ConfigService,
  ) {
    const baseDomain = this.configService.get<string>('BASE_DOMAIN');
    this.baseUrl =
      this.configService.get<string>('BASE_URL') ||
      (baseDomain ? `https://${baseDomain}` : 'http://localhost:3000');
  }

  async create(
    merchantId: string,
    createProductDto: CreateProductDto,
  ): Promise<ProductResponseDto> {
    await this.billingService.assertCanCreateProduct(merchantId);

    const db = this.databaseService.getDb();

    // Check slug uniqueness
    const existingProduct = await db
      .select()
      .from(products)
      .where(and(eq(products.merchantId, merchantId), eq(products.slug, createProductDto.slug)))
      .limit(1);

    if (existingProduct.length > 0) {
      throw new ConflictException({
        code: ErrorCode.CONFLICT,
        message: 'Product with this slug already exists',
        details: { field: 'slug' },
      });
    }

    // Validate category if provided
    if (createProductDto.categoryId) {
      const category = await db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.id, createProductDto.categoryId),
            eq(categories.merchantId, merchantId),
          ),
        )
        .limit(1);

      if (category.length === 0) {
        throw new BadRequestException({
          code: ErrorCode.VALIDATION_ERROR,
          message: 'Category not found or does not belong to this merchant',
          details: { field: 'categoryId' },
        });
      }
    }

    // Insert product
    const [newProduct] = await db
      .insert(products)
      .values({
        merchantId,
        title: createProductDto.title,
        slug: createProductDto.slug,
        summary: createProductDto.summary,
        description: createProductDto.description,
        categoryId: createProductDto.categoryId,
        priceText: `${createProductDto.priceAmount} ${createProductDto.priceCurrency}`,
        attributes: createProductDto.attributes
          ? JSON.stringify(createProductDto.attributes)
          : null,
        seo: createProductDto.seo ? JSON.stringify(createProductDto.seo) : null,
        status: 'draft',
      })
      .returning();

    this.logger.log(`Created product ${newProduct.id} for merchant ${merchantId}`);

    // Audit event
    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.PRODUCT_CREATED,
      entityType: EntityType.PRODUCT,
      entityId: newProduct.id,
      payload: {
        title: createProductDto.title,
        slug: createProductDto.slug,
      },
    });

    return this.mapToProductResponse(newProduct);
  }

  async findAll(
    merchantId: string,
    query: ProductListQueryDto,
  ): Promise<{ items: ProductListResponseDto[]; meta: PaginationMetaDto }> {
    const db = this.databaseService.getDb();
    const {
      page = 1,
      limit = 10,
      status,
      categoryId,
      q,
      sort = 'createdAt',
      order = 'desc',
    } = query;
    const offset = (page - 1) * limit;

    // Build where conditions
    const conditions = [eq(products.merchantId, merchantId)];

    if (status) {
      conditions.push(eq(products.status, status as any));
    }

    if (categoryId) {
      conditions.push(eq(products.categoryId, categoryId));
    }

    if (q) {
      conditions.push(or(like(products.title, `%${q}%`), like(products.slug, `%${q}%`))!);
    }

    // Build order by
    const sortField =
      sort === 'priceAmount'
        ? products.priceText
        : sort === 'updatedAt'
          ? products.updatedAt
          : products.createdAt;

    const orderBy = order === 'asc' ? asc(sortField) : desc(sortField);

    // Get total count
    const [{ total }] = await db
      .select({ total: count() })
      .from(products)
      .where(and(...conditions));

    // Get products
    const productList = await db
      .select({
        id: products.id,
        slug: products.slug,
        title: products.title,
        summary: products.summary,
        status: products.status,
        priceText: products.priceText,
        categoryId: products.categoryId,
        viewCount: products.viewCount,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
        categoryName: categories.name,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset);

    const items = productList.map((product) => this.mapToProductListResponse(product));

    const totalPages = Math.ceil(total / limit);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findOne(merchantId: string, id: string): Promise<ProductResponseDto> {
    const db = this.databaseService.getDb();

    const product = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.merchantId, merchantId)))
      .limit(1);

    if (product.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    return this.mapToProductResponse(product[0]);
  }

  async update(
    merchantId: string,
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<ProductUpdateResponseDto> {
    const db = this.databaseService.getDb();

    // Check product exists
    const existingProduct = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.merchantId, merchantId)))
      .limit(1);

    if (existingProduct.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    // Check slug uniqueness if updating slug
    if (updateProductDto.slug && updateProductDto.slug !== existingProduct[0].slug) {
      const slugConflict = await db
        .select()
        .from(products)
        .where(
          and(
            eq(products.merchantId, merchantId),
            eq(products.slug, updateProductDto.slug),
            sql`${products.id} != ${id}`,
          ),
        )
        .limit(1);

      if (slugConflict.length > 0) {
        throw new ConflictException({
          code: ErrorCode.CONFLICT,
          message: 'Product with this slug already exists',
          details: { field: 'slug' },
        });
      }
    }

    // Validate category if provided
    if (updateProductDto.categoryId) {
      const category = await db
        .select()
        .from(categories)
        .where(
          and(
            eq(categories.id, updateProductDto.categoryId),
            eq(categories.merchantId, merchantId),
          ),
        )
        .limit(1);

      if (category.length === 0) {
        throw new BadRequestException({
          code: ErrorCode.VALIDATION_ERROR,
          message: 'Category not found or does not belong to this merchant',
          details: { field: 'categoryId' },
        });
      }
    }

    // Build update values
    const updateValues: any = {
      updatedAt: new Date(),
    };

    if (updateProductDto.title !== undefined) updateValues.title = updateProductDto.title;
    if (updateProductDto.slug !== undefined) updateValues.slug = updateProductDto.slug;
    if (updateProductDto.summary !== undefined) updateValues.summary = updateProductDto.summary;
    if (updateProductDto.description !== undefined)
      updateValues.description = updateProductDto.description;
    if (updateProductDto.categoryId !== undefined)
      updateValues.categoryId = updateProductDto.categoryId;
    if (
      updateProductDto.priceAmount !== undefined ||
      updateProductDto.priceCurrency !== undefined
    ) {
      const priceAmount =
        updateProductDto.priceAmount ??
        parseInt(existingProduct[0].priceText?.split(' ')[0] || '0');
      const priceCurrency = updateProductDto.priceCurrency ?? 'IRR';
      updateValues.priceText = `${priceAmount} ${priceCurrency}`;
    }
    if (updateProductDto.attributes !== undefined)
      updateValues.attributes = updateProductDto.attributes
        ? JSON.stringify(updateProductDto.attributes)
        : null;
    if (updateProductDto.seo !== undefined)
      updateValues.seo = updateProductDto.seo ? JSON.stringify(updateProductDto.seo) : null;

    // Update product
    await db.update(products).set(updateValues).where(eq(products.id, id));

    this.logger.log(`Updated product ${id} for merchant ${merchantId}`);

    // Audit event
    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.PRODUCT_UPDATED,
      entityType: EntityType.PRODUCT,
      entityId: id,
      payload: updateProductDto as Record<string, unknown>,
    });

    return {
      id,
      updatedAt: new Date().toISOString(),
    };
  }

  async publish(merchantId: string, id: string): Promise<ProductPublishResponseDto> {
    const db = this.databaseService.getDb();

    // Check product exists
    const product = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.merchantId, merchantId)))
      .limit(1);

    if (product.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    const currentProduct = product[0];

    // Check current state
    if (currentProduct.status !== 'draft') {
      throw new BadRequestException({
        code: ErrorCode.BUSINESS_RULE_VIOLATION,
        message: 'Product must be in draft status to be published',
        details: { currentStatus: currentProduct.status },
      });
    }

    // Validate publish requirements
    if (!currentProduct.title || !currentProduct.slug) {
      throw new BadRequestException({
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Product must have title and slug to be published',
      });
    }

    if (!currentProduct.categoryId) {
      throw new BadRequestException({
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Product must have a category to be published',
      });
    }

    if (!currentProduct.priceText) {
      throw new BadRequestException({
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Product must have a price to be published',
      });
    }

    // Check for at least one media item
    const mediaCount = await db
      .select({ count: count() })
      .from(productMedia)
      .innerJoin(mediaObjects, eq(productMedia.mediaId, mediaObjects.id))
      .where(and(eq(productMedia.productId, id), eq(mediaObjects.status, 'uploaded')))
      .limit(1);

    if (mediaCount[0].count === 0) {
      throw new BadRequestException({
        code: ErrorCode.VALIDATION_ERROR,
        message: 'Product must have at least one uploaded media item to be published',
      });
    }

    // Update product status
    const [updatedProduct] = await db
      .update(products)
      .set({
        status: 'published',
        publishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    // Record status history
    await db.insert(productStatusHistory).values({
      productId: id,
      fromStatus: 'draft',
      toStatus: 'published',
      changedBy: merchantId,
    });

    this.logger.log(`Published product ${id} for merchant ${merchantId}`);

    // Audit event
    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.PRODUCT_PUBLISHED,
      entityType: EntityType.PRODUCT,
      entityId: id,
      payload: {
        fromStatus: 'draft',
        toStatus: 'published',
      },
    });

    return {
      id: updatedProduct.id,
      status: updatedProduct.status,
      publishedAt: updatedProduct.publishedAt!.toISOString(),
    };
  }

  async archive(merchantId: string, id: string): Promise<ProductArchiveResponseDto> {
    const db = this.databaseService.getDb();

    // Check product exists
    const product = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.merchantId, merchantId)))
      .limit(1);

    if (product.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    const currentProduct = product[0];

    // Check current state
    if (currentProduct.status === 'archived') {
      throw new BadRequestException({
        code: ErrorCode.BUSINESS_RULE_VIOLATION,
        message: 'Product is already archived',
        details: { currentStatus: currentProduct.status },
      });
    }

    const fromStatus = currentProduct.status;

    // Update product status
    const [updatedProduct] = await db
      .update(products)
      .set({
        status: 'archived',
        archivedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    // Record status history
    await db.insert(productStatusHistory).values({
      productId: id,
      fromStatus,
      toStatus: 'archived',
      changedBy: merchantId,
    });

    this.logger.log(`Archived product ${id} for merchant ${merchantId}`);

    // Audit event
    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.PRODUCT_ARCHIVED,
      entityType: EntityType.PRODUCT,
      entityId: id,
      payload: {
        fromStatus,
        toStatus: 'archived',
      },
    });

    return {
      id: updatedProduct.id,
      status: updatedProduct.status,
      updatedAt: updatedProduct.updatedAt.toISOString(),
    };
  }

  async deleteProduct(merchantId: string, id: string): Promise<void> {
    const db = this.databaseService.getDb();

    const existing = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.merchantId, merchantId)))
      .limit(1);

    if (!existing || existing.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    await db.delete(products).where(eq(products.id, id));

    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.PRODUCT_DELETED,
      entityType: EntityType.PRODUCT,
      entityId: id,
      payload: {},
    });
  }

  async bulkAction(
    merchantId: string,
    dto: { ids: string[]; action: 'publish' | 'archive' | 'delete' },
  ): Promise<{
    affected: number;
    failed: number;
    action: string;
    errors?: Array<{ id: string; message: string }>;
  }> {
    let affected = 0;
    let failed = 0;
    const errors: Array<{ id: string; message: string }> = [];

    for (const id of dto.ids) {
      try {
        if (dto.action === 'delete') {
          await this.deleteProduct(merchantId, id);
        } else if (dto.action === 'publish') {
          await this.publish(merchantId, id);
        } else if (dto.action === 'archive') {
          await this.archive(merchantId, id);
        }
        affected++;
      } catch (err) {
        failed++;
        errors.push({
          id,
          message: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    this.logger.log(`Bulk ${dto.action}: ${affected} affected, ${failed} failed`);

    return {
      affected,
      failed,
      action: dto.action,
      ...(errors.length > 0 ? { errors } : {}),
    };
  }

  async findPublic(
    query: PublicProductListQueryDto,
  ): Promise<{ items: ProductListResponseDto[]; meta: PaginationMetaDto }> {
    const db = this.databaseService.getDb();
    const {
      page = 1,
      limit = 10,
      categoryId,
      merchantId,
      q,
      sort = 'createdAt',
      order = 'desc',
    } = query;
    const offset = (page - 1) * limit;

    // Build where conditions - only published products
    const conditions = [eq(products.status, 'published')];

    if (categoryId) {
      conditions.push(eq(products.categoryId, categoryId));
    }

    if (merchantId) {
      conditions.push(eq(products.merchantId, merchantId));
    }

    if (q) {
      conditions.push(or(like(products.title, `%${q}%`), like(products.slug, `%${q}%`))!);
    }

    // Build order by
    const sortField =
      sort === 'priceAmount'
        ? products.priceText
        : sort === 'updatedAt'
          ? products.updatedAt
          : products.createdAt;

    const orderBy = order === 'asc' ? asc(sortField) : desc(sortField);

    // Get total count
    const [{ total }] = await db
      .select({ total: count() })
      .from(products)
      .where(and(...conditions));

    // Get products
    const productList = await db
      .select({
        id: products.id,
        slug: products.slug,
        title: products.title,
        summary: products.summary,
        status: products.status,
        priceText: products.priceText,
        categoryId: products.categoryId,
        viewCount: products.viewCount,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
        categoryName: categories.name,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset);

    // Fetch media for all products in a single query
    const productIds = productList.map((p) => p.id);
    const mediaItems = productIds.length
      ? await db
          .select({
            productId: productMedia.productId,
            id: mediaObjects.id,
            objectKey: mediaObjects.objectKey,
            status: mediaObjects.status,
            sortOrder: productMedia.sortOrder,
          })
          .from(productMedia)
          .innerJoin(mediaObjects, eq(productMedia.mediaId, mediaObjects.id))
          .where(
            and(inArray(productMedia.productId, productIds), eq(mediaObjects.status, 'uploaded')),
          )
          .orderBy(productMedia.sortOrder)
      : [];

    // Group media by product ID
    const mediaByProduct = new Map<string, typeof mediaItems>();
    for (const item of mediaItems) {
      const existing = mediaByProduct.get(item.productId) || [];
      existing.push(item);
      mediaByProduct.set(item.productId, existing);
    }

    const items = productList.map((product) => {
      const response = this.mapToProductListResponse(product);
      const media = mediaByProduct.get(product.id);
      if (media && media.length > 0) {
        response.media = media.map((m) => ({
          id: m.id,
          type: 'image',
          url: `${this.baseUrl}/uploads/${m.objectKey}`,
          sortOrder: m.sortOrder,
        }));
        response.mediaCount = media.length;
      }
      return response;
    });

    const totalPages = Math.ceil(total / limit);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findBySlugPublic(slug: string): Promise<ProductResponseDto> {
    const db = this.databaseService.getDb();

    const product = await db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.status, 'published')))
      .limit(1);

    if (product.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    // Increment view count
    await db
      .update(products)
      .set({ viewCount: sql`${products.viewCount} + 1` })
      .where(eq(products.id, product[0].id));

    return this.mapToProductResponse({ ...product[0], viewCount: (product[0].viewCount ?? 0) + 1 });
  }

  private mapToProductResponse(product: any): ProductResponseDto {
    const priceParts = product.priceText?.split(' ') || ['0', 'IRR'];
    const priceAmount = parseInt(priceParts[0]) || 0;
    const priceCurrency = priceParts[1] || 'IRR';

    const response: ProductResponseDto = {
      id: product.id,
      title: product.title,
      slug: product.slug,
      summary: product.summary,
      description: product.description,
      status: product.status,
      priceAmount,
      priceCurrency,
      categoryId: product.categoryId,
      viewCount: product.viewCount ?? 0,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
      publishedAt: product.publishedAt?.toISOString(),
      archivedAt: product.archivedAt?.toISOString(),
    };

    if (product.attributes) {
      response.attributes =
        typeof product.attributes === 'string'
          ? JSON.parse(product.attributes)
          : product.attributes;
    }
    if (product.seo) {
      response.seo = typeof product.seo === 'string' ? JSON.parse(product.seo) : product.seo;
    }

    return response;
  }

  private mapToProductListResponse(product: any): ProductListResponseDto {
    const priceParts = product.priceText?.split(' ') || ['0', 'IRR'];
    const priceAmount = parseInt(priceParts[0]) || 0;
    const priceCurrency = priceParts[1] || 'IRR';

    const response: ProductListResponseDto = {
      id: product.id,
      slug: product.slug,
      title: product.title,
      summary: product.summary,
      status: product.status,
      priceAmount,
      priceCurrency,
      viewCount: product.viewCount ?? 0,
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };

    if (product.categoryName) {
      response.category = {
        id: product.categoryId,
        name: product.categoryName,
      };
    }

    return response;
  }
}

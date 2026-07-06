// path: backend/src/modules/media/media.service.ts
import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../shared/database/database.service';
import { eq, and, desc } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { mediaObjects, productMedia, products } from '../../shared/database/schema';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { MediaUploadDto } from './dto/media-upload.dto';
import { MediaReorderDto } from './dto/media-reorder.dto';
import { AuditService, AuditEventType, EntityType } from '../../shared/services/audit.service';
import { StorageService } from '../../shared/services/storage/storage.service';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB in bytes

@Injectable()
export class MediaService implements OnModuleInit {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
    private readonly storageService: StorageService,
  ) {}

  async onModuleInit(): Promise<void> {
    // StorageService initializes providers on module init
  }

  private validateFile(file: Express.Multer.File): void {
    if (!file) {
      throw new BadRequestException({
        code: ErrorCode.VALIDATION_ERROR,
        message: 'File is required',
      });
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException({
        code: ErrorCode.MEDIA_INVALID_TYPE,
        message: `Invalid file type. Allowed types: ${ALLOWED_MIME_TYPES.join(', ')}`,
      });
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException({
        code: ErrorCode.MEDIA_TOO_LARGE,
        message: `File size exceeds maximum allowed size of ${MAX_FILE_SIZE / 1024 / 1024}MB`,
      });
    }
  }

  private generateObjectKey(productId: string, originalName: string): string {
    const extension = originalName.split('.').pop() || 'jpg';
    const uniqueId = randomUUID();
    return `products/${productId}/${uniqueId}.${extension}`;
  }

  private async saveFile(objectKey: string, buffer: Buffer, contentType: string): Promise<void> {
    try {
      await this.storageService.put(objectKey, buffer, contentType);
    } catch (error) {
      this.logger.error('Failed to save file', error);
      throw new BadRequestException({
        code: ErrorCode.MEDIA_UPLOAD_FAILED,
        message: 'Failed to save file',
      });
    }
  }

  private async deleteFile(objectKey: string): Promise<void> {
    await this.storageService.delete(objectKey);
  }

  private getPublicUrl(objectKey: string): string {
    return this.storageService.getPublicUrl(objectKey);
  }

  async uploadProductMedia(
    productId: string,
    file: Express.Multer.File,
    uploadDto: MediaUploadDto,
    merchantId: string,
  ): Promise<any> {
    this.validateFile(file);

    // Verify product exists and belongs to this merchant
    const product = await this.databaseService
      .getDb()
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.id, productId), eq(products.merchantId, merchantId)))
      .limit(1);

    if (!product.length) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    const objectKey = this.generateObjectKey(productId, file.originalname);

    try {
      // Save file to disk
      await this.saveFile(objectKey, file.buffer, file.mimetype);

      // Get current max sort order for product
      const currentMedia = await this.databaseService
        .getDb()
        .select({ sortOrder: productMedia.sortOrder })
        .from(productMedia)
        .where(eq(productMedia.productId, productId))
        .orderBy(desc(productMedia.sortOrder))
        .limit(1);

      const nextSortOrder =
        uploadDto.sortOrder ?? (currentMedia.length ? currentMedia[0].sortOrder + 1 : 0);

      // Create media object record
      const mediaObjectId = randomUUID();
      await this.databaseService.getDb().insert(mediaObjects).values({
        id: mediaObjectId,
        merchantId,
        objectKey,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        status: 'uploaded',
      });

      // Create product media relation
      await this.databaseService.getDb().insert(productMedia).values({
        id: randomUUID(),
        productId,
        mediaId: mediaObjectId,
        sortOrder: nextSortOrder,
      });

      // Audit event
      await this.auditService.logEvent({
        actorId: merchantId,
        actorType: 'merchant',
        eventType: AuditEventType.MEDIA_UPLOADED,
        entityType: EntityType.MEDIA,
        entityId: mediaObjectId,
        payload: { productId, mimeType: file.mimetype, sizeBytes: file.size },
      });

      return {
        id: mediaObjectId,
        productId,
        status: 'ready',
        type: 'image',
        mimeType: file.mimetype,
        sizeBytes: file.size,
        url: this.getPublicUrl(objectKey),
        alt: uploadDto.alt,
        sortOrder: nextSortOrder,
        createdAt: new Date().toISOString(),
      };
    } catch (error) {
      // Clean up file if database operation fails
      await this.deleteFile(objectKey);
      throw error;
    }
  }

  async reorderProductMedia(
    productId: string,
    reorderDto: MediaReorderDto,
    merchantId: string,
  ): Promise<any> {
    // Verify product exists and belongs to this merchant
    const product = await this.databaseService
      .getDb()
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.id, productId), eq(products.merchantId, merchantId)))
      .limit(1);

    if (!product.length) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    // Update sort orders
    for (const item of reorderDto.items) {
      await this.databaseService
        .getDb()
        .update(productMedia)
        .set({ sortOrder: item.sortOrder })
        .where(and(eq(productMedia.productId, productId), eq(productMedia.mediaId, item.id)));
    }

    // Audit event
    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.MEDIA_REORDERED,
      entityType: EntityType.MEDIA,
      entityId: productId,
      payload: { productId, mediaCount: reorderDto.items.length },
    });

    return { updated: true };
  }

  async deleteProductMedia(productId: string, mediaId: string, merchantId: string): Promise<any> {
    // Verify product exists and belongs to this merchant
    const product = await this.databaseService
      .getDb()
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.id, productId), eq(products.merchantId, merchantId)))
      .limit(1);

    if (!product.length) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Product not found',
      });
    }

    // Get media object info
    const mediaRelation = await this.databaseService
      .getDb()
      .select({
        mediaId: productMedia.mediaId,
        objectKey: mediaObjects.objectKey,
      })
      .from(productMedia)
      .innerJoin(mediaObjects, eq(productMedia.mediaId, mediaObjects.id))
      .where(and(eq(productMedia.productId, productId), eq(productMedia.mediaId, mediaId)))
      .limit(1);

    if (!mediaRelation.length) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Media not found',
      });
    }

    // Soft delete media object
    await this.databaseService
      .getDb()
      .update(mediaObjects)
      .set({ status: 'deleted', deletedAt: new Date() })
      .where(eq(mediaObjects.id, mediaId));

    // Delete product media relation
    await this.databaseService
      .getDb()
      .delete(productMedia)
      .where(and(eq(productMedia.productId, productId), eq(productMedia.mediaId, mediaId)));

    // Delete physical file
    await this.deleteFile(mediaRelation[0].objectKey);

    // Audit event
    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.MEDIA_DELETED,
      entityType: EntityType.MEDIA,
      entityId: mediaId,
      payload: { productId, objectKey: mediaRelation[0].objectKey },
    });

    return { deleted: true };
  }

  async getProductMedia(productId: string, merchantId?: string): Promise<any[]> {
    const conditions = [eq(productMedia.productId, productId), eq(mediaObjects.status, 'uploaded')];

    // If merchantId provided, verify product ownership
    if (merchantId) {
      conditions.push(eq(products.merchantId, merchantId));
    }

    const media = await this.databaseService
      .getDb()
      .select({
        id: mediaObjects.id,
        objectKey: mediaObjects.objectKey,
        mimeType: mediaObjects.mimeType,
        sizeBytes: mediaObjects.sizeBytes,
        status: mediaObjects.status,
        sortOrder: productMedia.sortOrder,
        createdAt: mediaObjects.createdAt,
      })
      .from(productMedia)
      .innerJoin(mediaObjects, eq(productMedia.mediaId, mediaObjects.id))
      .innerJoin(products, eq(productMedia.productId, products.id))
      .where(and(...conditions))
      .orderBy(productMedia.sortOrder);

    return media.map((item) => ({
      id: item.id,
      status: 'ready',
      type: 'image',
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      url: this.getPublicUrl(item.objectKey),
      sortOrder: item.sortOrder,
      createdAt: item.createdAt.toISOString(),
    }));
  }
}

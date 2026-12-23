// path: backend/src/modules/media/media.service.ts
import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import sharp from 'sharp';
import { DatabaseService } from '../../shared/database/database.service';
import { eq, and, desc, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { mediaObjects, productMedia, products, merchants } from '../../shared/database/schema';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { MediaUploadDto } from './dto/media-upload.dto';
import { MediaReorderDto } from './dto/media-reorder.dto';
import { AuditService, AuditEventType, EntityType } from '../../shared/services/audit.service';
import { StorageService } from '../../shared/services/storage/storage.service';
import { BillingService } from '../billing/billing.service';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB in bytes

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly auditService: AuditService,
    private readonly storageService: StorageService,
    private readonly billingService: BillingService,
  ) {}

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

  private async decodeImage(file: Express.Multer.File) {
    // Re-encode validated raster data without EXIF or the original filename.
    try {
      const image = sharp(file.buffer, { limitInputPixels: 25000000, failOn: 'error' });
      const { format } = await image.metadata();
      if (!format || `image/${format}` !== file.mimetype) throw new Error('Type mismatch');
      return { buffer: await image.rotate().toBuffer(), format };
    } catch {
      throw new BadRequestException({
        code: ErrorCode.MEDIA_INVALID_TYPE,
        message: 'تصویر معتبر با فرمت JPEG، PNG یا WebP انتخاب کنید.',
      });
    }
  }

  private async saveFile(objectKey: string, buffer: Buffer, contentType: string): Promise<void> {
    try {
      await this.storageService.put(objectKey, buffer, contentType);
    } catch {
      this.logger.error('Failed to save file');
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

    const { buffer, format } = await this.decodeImage(file);
    const objectKey = `products/${productId}/${randomUUID()}.${format}`;

    let saveStarted = false;
    const mediaObjectId = randomUUID();
    try {
      const nextSortOrder = await this.databaseService.getDb().transaction(async (tx) => {
        await tx
          .select({ id: merchants.id })
          .from(merchants)
          .where(eq(merchants.id, merchantId))
          .for('update');
        await tx.execute(sql`SELECT pg_advisory_xact_lock(7928611)`);
        const [owned] = await tx
          .select({ id: products.id })
          .from(products)
          .where(and(eq(products.id, productId), eq(products.merchantId, merchantId)))
          .for('update');
        if (!owned) throw new NotFoundException('Product not found');
        await this.billingService.assertCanUploadMedia(merchantId, buffer.length, tx);
        saveStarted = true;
        await this.saveFile(objectKey, buffer, file.mimetype);
        const currentMedia = await tx
          .select({ sortOrder: productMedia.sortOrder })
          .from(productMedia)
          .where(eq(productMedia.productId, productId))
          .orderBy(desc(productMedia.sortOrder))
          .limit(1);
        const sortOrder =
          uploadDto.sortOrder ?? (currentMedia.length ? currentMedia[0].sortOrder + 1 : 0);
        await tx
          .insert(mediaObjects)
          .values({
            id: mediaObjectId,
            merchantId,
            objectKey,
            mimeType: file.mimetype,
            sizeBytes: buffer.length,
            status: 'uploaded',
          });
        await tx
          .insert(productMedia)
          .values({ id: randomUUID(), productId, mediaId: mediaObjectId, sortOrder });
        return sortOrder;
      });

      // Audit event
      await this.auditService.logEvent({
        actorId: merchantId,
        actorType: 'merchant',
        eventType: AuditEventType.MEDIA_UPLOADED,
        entityType: EntityType.MEDIA,
        entityId: mediaObjectId,
        payload: { productId, mimeType: file.mimetype, sizeBytes: buffer.length },
      });

      return {
        id: mediaObjectId,
        productId,
        status: 'ready',
        type: 'image',
        mimeType: file.mimetype,
        sizeBytes: buffer.length,
        url: this.getPublicUrl(objectKey),
        alt: uploadDto.alt,
        sortOrder: nextSortOrder,
        createdAt: new Date().toISOString(),
      };
    } catch (error) {
      // Clean up file if database operation fails
      if (saveStarted) await this.deleteFile(objectKey);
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
      .where(
        and(
          eq(productMedia.productId, productId),
          eq(productMedia.mediaId, mediaId),
          eq(mediaObjects.merchantId, merchantId),
        ),
      )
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
      .where(and(eq(mediaObjects.id, mediaId), eq(mediaObjects.merchantId, merchantId)));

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
      conditions.push(eq(products.merchantId, merchantId), eq(mediaObjects.merchantId, merchantId));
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

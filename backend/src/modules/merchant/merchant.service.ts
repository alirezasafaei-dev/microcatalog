import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { eq, and, sql, count } from 'drizzle-orm';
import { DatabaseService } from '../../shared/database/database.service';
import { merchants, merchantSettings, products, categories } from '../../shared/database/schema';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CompleteOnboardingDto } from './dto/complete-onboarding.dto';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import {
  MerchantProfileResponseDto,
  MerchantSettingsResponseDto,
  MerchantUpdateResponseDto,
} from './dto/merchant-response.dto';
import { publicContact, privatePhones, publicMerchant, publicText } from './public-merchant';
import { ErrorCode } from '../../shared/enums/error-codes.enum';
import { AuditService, AuditEventType, EntityType } from '../../shared/services/audit.service';

@Injectable()
export class MerchantService {
  private readonly logger = new Logger(MerchantService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly auditService: AuditService,
  ) {}

  async getProfile(
    merchantId: string,
    membershipRole = 'owner',
  ): Promise<MerchantProfileResponseDto> {
    const db = this.databaseService.getDb();

    const result = await db.select().from(merchants).where(eq(merchants.id, merchantId)).limit(1);

    if (result.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Merchant not found',
      });
    }

    const merchant = result[0];

    return {
      id: merchant.id,
      phone: merchant.phone,
      displayName: merchant.displayName,
      slug: merchant.slug,
      bio: merchant.bio ?? undefined,
      membershipRole,
      status: merchant.status,
      isActive: merchant.isActive,
      createdAt: merchant.createdAt.toISOString(),
      updatedAt: merchant.updatedAt.toISOString(),
    };
  }

  async getPublicProfile(slug: string): Promise<any> {
    const db = this.databaseService.getDb();

    const result = await db
      .select({
        id: merchants.id,
        displayName: merchants.displayName,
        loginPhones: privatePhones(),
        slug: merchants.slug,
        bio: merchants.bio,
        createdAt: merchants.createdAt,
      })
      .from(merchants)
      .where(and(eq(merchants.slug, slug), publicMerchant()))
      .limit(1);

    if (result.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Store not found',
      });
    }

    const merchant = result[0];

    // Get settings
    const settings = await db
      .select()
      .from(merchantSettings)
      .where(eq(merchantSettings.merchantId, merchant.id))
      .limit(1);

    return {
      id: merchant.id,
      displayName: publicText(merchant.displayName, merchant.loginPhones) ?? 'فروشگاه',
      slug: merchant.slug,
      bio: publicText(merchant.bio, merchant.loginPhones),
      settings:
        settings.length > 0
          ? {
              contactPhone: publicContact(settings[0].contactPhone, merchant.loginPhones),
              contactWhatsapp: publicContact(settings[0].contactWhatsapp, merchant.loginPhones),
              address: publicText(settings[0].address, merchant.loginPhones),
              locationLat: publicText(settings[0].locationLat, merchant.loginPhones),
              locationLng: publicText(settings[0].locationLng, merchant.loginPhones),
            }
          : null,
      createdAt: merchant.createdAt.toISOString(),
    };
  }

  async updateProfile(
    merchantId: string,
    dto: UpdateProfileDto,
  ): Promise<MerchantUpdateResponseDto> {
    const db = this.databaseService.getDb();

    const existing = await db.select().from(merchants).where(eq(merchants.id, merchantId)).limit(1);

    if (existing.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Merchant not found',
      });
    }

    if (dto.slug && dto.slug !== existing[0].slug) {
      const slugConflict = await db
        .select()
        .from(merchants)
        .where(and(eq(merchants.slug, dto.slug), sql`${merchants.id} != ${merchantId}`))
        .limit(1);

      if (slugConflict.length > 0) {
        throw new ConflictException({
          code: ErrorCode.CONFLICT,
          message: 'Merchant with this slug already exists',
          details: { field: 'slug' },
        });
      }
    }

    const updateValues: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (dto.displayName !== undefined) updateValues.displayName = dto.displayName;
    if (dto.slug !== undefined) updateValues.slug = dto.slug;
    if (dto.bio !== undefined) updateValues.bio = dto.bio;

    await db.update(merchants).set(updateValues).where(eq(merchants.id, merchantId));

    this.logger.log(`Updated profile for merchant ${merchantId}`);

    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.PRODUCT_UPDATED,
      entityType: EntityType.MERCHANT,
      entityId: merchantId,
      payload: dto as Record<string, unknown>,
    });

    return { updatedAt: new Date().toISOString() };
  }

  async getSettings(merchantId: string): Promise<MerchantSettingsResponseDto> {
    const db = this.databaseService.getDb();

    const result = await db
      .select()
      .from(merchantSettings)
      .where(eq(merchantSettings.merchantId, merchantId))
      .limit(1);

    if (result.length === 0) {
      const [newSettings] = await db.insert(merchantSettings).values({ merchantId }).returning();

      return {
        merchantId: newSettings.merchantId,
        theme: newSettings.theme,
        contactPhone: newSettings.contactPhone ?? undefined,
        contactWhatsapp: newSettings.contactWhatsapp ?? undefined,
        address: newSettings.address ?? undefined,
        locationLat: newSettings.locationLat ?? undefined,
        locationLng: newSettings.locationLng ?? undefined,
        createdAt: newSettings.createdAt.toISOString(),
        updatedAt: newSettings.updatedAt.toISOString(),
      };
    }

    const settings = result[0];

    return {
      merchantId: settings.merchantId,
      theme: settings.theme,
      contactPhone: settings.contactPhone ?? undefined,
      contactWhatsapp: settings.contactWhatsapp ?? undefined,
      address: settings.address ?? undefined,
      locationLat: settings.locationLat ?? undefined,
      locationLng: settings.locationLng ?? undefined,
      createdAt: settings.createdAt.toISOString(),
      updatedAt: settings.updatedAt.toISOString(),
    };
  }

  async updateSettings(
    merchantId: string,
    dto: UpdateSettingsDto,
  ): Promise<MerchantUpdateResponseDto> {
    const db = this.databaseService.getDb();

    const existing = await db
      .select()
      .from(merchantSettings)
      .where(eq(merchantSettings.merchantId, merchantId))
      .limit(1);

    if (existing.length === 0) {
      const updateValues: Record<string, unknown> = { merchantId };
      if (dto.theme !== undefined) updateValues.theme = dto.theme;
      if (dto.contactPhone !== undefined) updateValues.contactPhone = dto.contactPhone;
      if (dto.contactWhatsapp !== undefined) updateValues.contactWhatsapp = dto.contactWhatsapp;
      if (dto.address !== undefined) updateValues.address = dto.address;
      if (dto.locationLat !== undefined) updateValues.locationLat = dto.locationLat;
      if (dto.locationLng !== undefined) updateValues.locationLng = dto.locationLng;

      await db.insert(merchantSettings).values(updateValues as any);
    } else {
      const updateValues: Record<string, unknown> = {
        updatedAt: new Date(),
      };

      if (dto.theme !== undefined) updateValues.theme = dto.theme;
      if (dto.contactPhone !== undefined) updateValues.contactPhone = dto.contactPhone;
      if (dto.contactWhatsapp !== undefined) updateValues.contactWhatsapp = dto.contactWhatsapp;
      if (dto.address !== undefined) updateValues.address = dto.address;
      if (dto.locationLat !== undefined) updateValues.locationLat = dto.locationLat;
      if (dto.locationLng !== undefined) updateValues.locationLng = dto.locationLng;

      await db
        .update(merchantSettings)
        .set(updateValues)
        .where(eq(merchantSettings.merchantId, merchantId));
    }

    this.logger.log(`Updated settings for merchant ${merchantId}`);

    await this.auditService.logEvent({
      actorId: merchantId,
      actorType: 'merchant',
      eventType: AuditEventType.PRODUCT_UPDATED,
      entityType: EntityType.MERCHANT,
      entityId: merchantId,
      payload: dto as Record<string, unknown>,
    });

    return { updatedAt: new Date().toISOString() };
  }

  async getStats(merchantId: string): Promise<{
    totalProducts: number;
    publishedProducts: number;
    draftProducts: number;
    archivedProducts: number;
    totalCategories: number;
    totalViews: number;
  }> {
    const db = this.databaseService.getDb();

    const [totalProducts] = await db
      .select({ total: count() })
      .from(products)
      .where(eq(products.merchantId, merchantId));

    const [publishedProducts] = await db
      .select({ total: count() })
      .from(products)
      .where(and(eq(products.merchantId, merchantId), eq(products.status, 'published')));

    const [draftProducts] = await db
      .select({ total: count() })
      .from(products)
      .where(and(eq(products.merchantId, merchantId), eq(products.status, 'draft')));

    const [archivedProducts] = await db
      .select({ total: count() })
      .from(products)
      .where(and(eq(products.merchantId, merchantId), eq(products.status, 'archived')));

    const [totalCategories] = await db
      .select({ total: count() })
      .from(categories)
      .where(eq(categories.merchantId, merchantId));

    const [totalViews] = await db
      .select({ total: sql<number>`coalesce(sum(${products.viewCount}), 0)` })
      .from(products)
      .where(eq(products.merchantId, merchantId));

    return {
      totalProducts: totalProducts.total,
      publishedProducts: publishedProducts.total,
      draftProducts: draftProducts.total,
      archivedProducts: archivedProducts.total,
      totalCategories: totalCategories.total,
      totalViews: totalViews.total,
    };
  }

  async getOnboardingStatus(merchantId: string) {
    const db = this.databaseService.getDb();
    const result = await db.select().from(merchants).where(eq(merchants.id, merchantId)).limit(1);

    if (result.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Merchant not found',
      });
    }

    const merchant = result[0];
    return {
      completed: Boolean(merchant.onboardingCompletedAt),
      displayName: merchant.displayName,
      slug: merchant.slug,
      bio: merchant.bio ?? undefined,
    };
  }

  async completeOnboarding(
    merchantId: string,
    dto: CompleteOnboardingDto,
  ): Promise<{ completed: boolean; slug: string }> {
    const db = this.databaseService.getDb();
    const existing = await db.select().from(merchants).where(eq(merchants.id, merchantId)).limit(1);

    if (existing.length === 0) {
      throw new NotFoundException({
        code: ErrorCode.NOT_FOUND,
        message: 'Merchant not found',
      });
    }

    const slugConflict = await db
      .select()
      .from(merchants)
      .where(and(eq(merchants.slug, dto.slug), sql`${merchants.id} != ${merchantId}`))
      .limit(1);

    if (slugConflict.length > 0) {
      throw new ConflictException({
        code: ErrorCode.CONFLICT,
        message: 'Merchant with this slug already exists',
        details: { field: 'slug' },
      });
    }

    const now = new Date();
    await db
      .update(merchants)
      .set({
        displayName: dto.displayName,
        slug: dto.slug,
        bio: dto.bio ?? null,
        onboardingCompletedAt: now,
        updatedAt: now,
      })
      .where(eq(merchants.id, merchantId));

    this.logger.log(`Onboarding completed for merchant ${merchantId}`);

    return { completed: true, slug: dto.slug };
  }
}

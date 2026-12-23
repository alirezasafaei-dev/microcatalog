import {
  ConflictException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { and, count, desc, eq, gt, sql } from 'drizzle-orm';
import { DatabaseService } from '../../shared/database/database.service';
import {
  merchants,
  orderRequests,
  products,
  type OrderRequest,
} from '../../shared/database/schema';
import { PaginationDto } from '../../shared/dto/pagination.dto';
import { privatePhones, publicMerchant, publicText } from '../merchant/public-merchant';
import { parseProductPrice } from '../product/product-price';
import { DecideOrderDto, RequestOrderDto } from './order.dto';
import { ordersPdf } from './order-pdf';
import { ordersWorkbook } from './order-workbook';

const panelFields = {
  id: orderRequests.id,
  productTitle: orderRequests.productTitle,
  quantity: orderRequests.quantity,
  priceAmount: orderRequests.priceAmount,
  priceCurrency: orderRequests.priceCurrency,
  contactPhone: orderRequests.contactPhone,
  status: orderRequests.status,
  createdAt: orderRequests.createdAt,
};

function receipt(row: OrderRequest, body: RequestOrderDto) {
  if (
    row.productId !== body.productId.toLowerCase() ||
    row.quantity !== body.quantity ||
    row.contactPhone !== body.contactPhone ||
    row.priceAmount !== body.expectedPriceAmount ||
    row.priceCurrency !== body.expectedPriceCurrency
  ) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_CONFLICT',
      message: 'این شناسه برای درخواست دیگری استفاده شده است.',
    });
  }
  return { trackingCode: row.trackingCode, status: row.status };
}

function csvCell(value: string | number) {
  const text = String(value).replace(/[\r\n\t]+/g, ' ');
  const asText = /^[\s\p{Cf}]*[=+@\-＝＋＠－]/u.test(text) ? "'" + text : text;
  return '"' + asText.replace(/"/g, '""') + '"';
}

@Injectable()
export class OrderService {
  constructor(private readonly database: DatabaseService) {}

  async create(merchantSlug: string, body: RequestOrderDto) {
    return this.database.getDb().transaction(async (tx) => {
      // A shared lock keeps suspension from racing the availability check.
      const [shop] = await tx
        .select({ id: merchants.id, loginPhones: privatePhones() })
        .from(merchants)
        .where(and(eq(merchants.slug, merchantSlug), publicMerchant()))
        .for('share');
      if (!shop) throw new NotFoundException();

      const intent = and(
        eq(orderRequests.merchantId, shop.id),
        eq(orderRequests.idempotencyKey, body.idempotencyKey),
      );
      // Serialize the short duplicate check with price changes and other submits for this item.
      // No stock is reserved. A retry of a committed request can outlive a removed product.
      const [product] = await tx
        .select()
        .from(products)
        .where(
          and(
            eq(products.id, body.productId),
            eq(products.merchantId, shop.id),
            eq(products.status, 'published'),
          ),
        )
        .for('update');
      const [previous] = await tx.select().from(orderRequests).where(intent);
      if (previous) return receipt(previous, body);
      if (!product || !publicText(product.slug, shop.loginPhones)) throw new NotFoundException();

      const price = parseProductPrice(product.priceText);
      if (product.availabilityStatus !== 'in_stock' || !price || price.priceAmount === 0) {
        throw new ConflictException({
          code: 'PRODUCT_UNAVAILABLE',
          message: 'این کالا در حال حاضر قابل سفارش نیست.',
        });
      }
      if (
        price.priceAmount !== body.expectedPriceAmount ||
        price.priceCurrency !== body.expectedPriceCurrency
      ) {
        throw new ConflictException({
          code: 'PRICE_CHANGED',
          message: 'قیمت تغییر کرده است. قیمت جدید را بررسی کنید.',
        });
      }

      const [duplicate] = await tx
        .select({ id: orderRequests.id })
        .from(orderRequests)
        .where(
          and(
            eq(orderRequests.merchantId, shop.id),
            eq(orderRequests.productId, product.id),
            eq(orderRequests.contactPhone, body.contactPhone),
            eq(orderRequests.quantity, body.quantity),
            gt(orderRequests.createdAt, sql`now() - interval '1 minute'`),
          ),
        )
        .limit(1);
      if (duplicate) {
        throw new ConflictException({
          code: 'DUPLICATE_REQUEST',
          message: 'درخواست مشابهی در یک دقیقهٔ گذشته ثبت شده است.',
        });
      }

      const [created] = await tx
        .insert(orderRequests)
        .values({
          merchantId: shop.id,
          productId: product.id,
          productTitle: product.title,
          quantity: body.quantity,
          ...price,
          contactPhone: body.contactPhone,
          idempotencyKey: body.idempotencyKey,
          trackingCode: randomBytes(16).toString('hex'),
        })
        .onConflictDoNothing({ target: [orderRequests.merchantId, orderRequests.idempotencyKey] })
        .returning();
      // The same key can race on two different products, which have different row locks.
      if (!created) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_CONFLICT',
          message: 'شناسهٔ درخواست قبلاً استفاده شده است.',
        });
      }
      return receipt(created, body);
    });
  }

  async track(code: string) {
    const [order] = await this.database
      .getDb()
      .select({ status: orderRequests.status })
      .from(orderRequests)
      .where(eq(orderRequests.trackingCode, code));
    if (!order) throw new NotFoundException();
    return order;
  }

  private panelQuery(merchantId: string) {
    return this.database
      .getDb()
      .select(panelFields)
      .from(orderRequests)
      .where(eq(orderRequests.merchantId, merchantId))
      .orderBy(desc(orderRequests.createdAt), desc(orderRequests.id));
  }

  async pendingCount(merchantId: string) {
    const [row] = await this.database
      .getDb()
      .select({ pending: count() })
      .from(orderRequests)
      .where(and(eq(orderRequests.merchantId, merchantId), eq(orderRequests.status, 'pending')));
    return { pending: row.pending };
  }
  async list(merchantId: string, { page = 1, limit = 20 }: PaginationDto) {
    const [items, [{ total }]] = await Promise.all([
      this.panelQuery(merchantId)
        .limit(limit)
        .offset((page - 1) * limit),
      this.database
        .getDb()
        .select({ total: count() })
        .from(orderRequests)
        .where(eq(orderRequests.merchantId, merchantId)),
    ]);
    return { items, meta: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async decide(merchantId: string, id: string, { status }: DecideOrderDto) {
    const db = this.database.getDb();
    const scoped = and(eq(orderRequests.id, id), eq(orderRequests.merchantId, merchantId));
    const [updated] = await db
      .update(orderRequests)
      .set({ status, decidedAt: new Date() })
      .where(and(scoped, eq(orderRequests.status, 'pending')))
      .returning(panelFields);
    if (updated) return updated;
    const [found] = await db.select({ id: orderRequests.id }).from(orderRequests).where(scoped);
    if (!found) throw new NotFoundException();
    throw new ConflictException('این درخواست قبلاً تعیین تکلیف شده است.');
  }

  async exportReport(merchantId: string, format: 'pdf' | 'xlsx') {
    // Limit expensive renders without silently truncating the merchant's report.
    const limit = format === 'pdf' ? 1000 : 10000;
    const rows = await this.panelQuery(merchantId).limit(limit + 1);
    if (rows.length > limit) throw new PayloadTooLargeException();
    return format === 'pdf' ? ordersPdf(rows) : ordersWorkbook(rows);
  }

  async exportCsv(merchantId: string) {
    const orders = await this.panelQuery(merchantId);
    const lines = ['id,product,quantity,unit_price,currency,contact,status,created_at'];
    for (const order of orders) {
      lines.push(
        [
          order.id,
          order.productTitle,
          order.quantity,
          order.priceAmount,
          order.priceCurrency,
          order.contactPhone,
          order.status,
          order.createdAt.toISOString(),
        ]
          .map(csvCell)
          .join(','),
      );
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }
}

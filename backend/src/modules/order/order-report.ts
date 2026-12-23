import type { OrderRequest } from '../../shared/database/schema';

// Explicit allow-list shared by both report formats. No tracking or retry capabilities.
export type ExportOrder = Pick<
  OrderRequest,
  | 'id'
  | 'quantity'
  | 'productTitle'
  | 'priceAmount'
  | 'priceCurrency'
  | 'contactPhone'
  | 'status'
  | 'createdAt'
>;

const statusLabels = {
  pending: 'در انتظار',
  confirmed: 'تأیید شده',
  rejected: 'رد شده',
} as const;

const tehran = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', {
  timeZone: 'Asia/Tehran',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
});

export function reportDate(instant: Date) {
  const values = Object.fromEntries(
    tehran.formatToParts(instant).map(({ type, value }) => [type, value]),
  );
  return {
    date: `${values.year}/${values.month}/${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

export function reportRow(order: ExportOrder) {
  return {
    ...reportDate(order.createdAt),
    title: order.productTitle
      .replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF\u202a-\u202e\u2066-\u2069]+/gu, ' ')
      .trim(),
    phone: order.contactPhone.replace(/^\+98/, '0'),
    quantity: order.quantity,
    unit: order.priceAmount,
    total: BigInt(order.quantity) * BigInt(order.priceAmount),
    status: statusLabels[order.status],
    id: order.id,
  };
}

export function reportCounts(orders: ExportOrder[]) {
  const counts = { pending: 0, confirmed: 0, rejected: 0 };
  for (const order of orders) counts[order.status]++;
  return counts;
}

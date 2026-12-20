import {
  getAdminOrders,
  OrderApiError,
  getPublicOrderStatus,
  submitPublicOrder,
} from '@/lib/orders';

const originalFetch = global.fetch;

describe('public order API client', () => {
  afterEach(() => {
    global.fetch = originalFetch;
    localStorage.clear();
  });

  it('submits the server-priced request with its idempotency key', async () => {
    const idempotencyKey = crypto.randomUUID();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: () =>
        Promise.resolve(
          JSON.stringify({
            success: true,
            data: { trackingCode: '0123456789abcdef0123456789abcdef', status: 'pending' },
          }),
        ),
    });

    await expect(
      submitPublicOrder('demo-store', {
        productId: 'product-1',
        quantity: 2,
        contactPhone: '+989121234567',
        expectedPriceAmount: 240000,
        expectedPriceCurrency: 'IRR',
        idempotencyKey,
      }),
    ).resolves.toEqual({ trackingCode: '0123456789abcdef0123456789abcdef', status: 'pending' });

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/public/stores/demo-store/orders'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          productId: 'product-1',
          quantity: 2,
          contactPhone: '+989121234567',
          expectedPriceAmount: 240000,
          expectedPriceCurrency: 'IRR',
          idempotencyKey,
        }),
      }),
    );
  });

  it('preserves a server conflict code for the UI to resolve', async () => {
    const idempotencyKey = crypto.randomUUID();
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      text: () =>
        Promise.resolve(
          JSON.stringify({
            success: false,
            error: { code: 'PRICE_CHANGED', message: 'Price changed' },
          }),
        ),
    });

    await expect(
      submitPublicOrder('demo-store', {
        productId: 'product-1',
        quantity: 1,
        contactPhone: '+989121234567',
        expectedPriceAmount: 120000,
        expectedPriceCurrency: 'IRR',
        idempotencyKey,
      }),
    ).rejects.toMatchObject<Partial<OrderApiError>>({ code: 'PRICE_CHANGED' });
  });

  it.each([
    {},
    { success: true, data: {} },
    { success: true, data: { trackingCode: 'short', status: 'pending' } },
    { success: true, data: { trackingCode: '0123456789abcdef0123456789abcdef', status: 'paid' } },
  ])('does not claim success for an incomplete or invalid receipt %j', async (reply) => {
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: true, text: () => Promise.resolve(JSON.stringify(reply)) });
    await expect(
      submitPublicOrder('demo-store', {
        productId: 'product-1',
        quantity: 1,
        contactPhone: '+989000000001',
        expectedPriceAmount: 100,
        expectedPriceCurrency: 'IRR',
        idempotencyKey: crypto.randomUUID(),
      }),
    ).rejects.toThrow();
  });

  it('returns only the public status and never admits an unknown status', async () => {
    const raw = { status: 'pending', contactPhone: 'private' };
    global.fetch = jest
      .fn()
      .mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(JSON.stringify({ success: true, data: raw })),
      });
    await expect(getPublicOrderStatus('0123456789abcdef0123456789abcdef')).resolves.toEqual({
      status: 'pending',
    });
    raw.status = 'paid';
    await expect(getPublicOrderStatus('0123456789abcdef0123456789abcdef')).rejects.toThrow();
  });

  it('requests only the non-sensitive public order state', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(JSON.stringify({ success: true, data: { status: 'confirmed' } })),
    });

    await expect(getPublicOrderStatus('0123456789abcdef0123456789abcdef')).resolves.toEqual({
      status: 'confirmed',
    });
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/public/orders/track'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ trackingCode: '0123456789abcdef0123456789abcdef' }),
      }),
    );
  });

  it('uses the authenticated merchant order endpoint', async () => {
    localStorage.setItem('microcatalog_token', 'test-token');
    localStorage.setItem('microcatalog_token_expiry', '2099-01-01T00:00:00.000Z');
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: () =>
        Promise.resolve(
          JSON.stringify({
            success: true,
            data: { items: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 } },
          }),
        ),
    });
    await expect(getAdminOrders()).resolves.toMatchObject({ items: [] });
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/admin/orders?page=1&limit=20'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
      }),
    );
  });
});

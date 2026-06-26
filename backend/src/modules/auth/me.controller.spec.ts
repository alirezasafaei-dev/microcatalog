import { MeController } from './me.controller';
import { CurrentMerchant } from './auth.types';

describe('MeController', () => {
  it('returns the authenticated merchant profile and session id', () => {
    const controller = new MeController();
    const now = new Date('2026-06-26T00:00:00.000Z');
    const current = {
      sessionId: 'session-1',
      merchant: {
        id: 'merchant-1',
        phone: '+15551234567',
        displayName: 'Demo Seller',
        slug: 'demo-seller',
        bio: null,
        status: 'active',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    } satisfies CurrentMerchant;

    expect(controller.getMe(current)).toEqual({
      merchant: {
        id: 'merchant-1',
        phone: '+15551234567',
        displayName: 'Demo Seller',
        slug: 'demo-seller',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
      session: {
        id: 'session-1',
      },
    });
  });
});

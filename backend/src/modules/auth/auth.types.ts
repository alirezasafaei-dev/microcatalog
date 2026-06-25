import { Merchant } from '../../shared/database/schema';

export interface AuthSessionView {
  token: string;
  expiresAt: Date;
  merchant: Pick<Merchant, 'id' | 'phone' | 'displayName' | 'slug' | 'status'>;
}

export interface CurrentMerchant {
  sessionId: string;
  merchant: Merchant;
}

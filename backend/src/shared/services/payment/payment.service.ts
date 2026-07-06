import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type PaymentProviderType = 'MOCK' | 'ZARINPAL';

export type PaymentCheckoutResult = {
  redirectUrl: string;
  providerRef: string;
  callbackRef: string;
};

export type PaymentVerifyResult = {
  paid: boolean;
  providerRef?: string;
};

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);
  private readonly timeoutMs = 10000;

  constructor(private readonly configService: ConfigService) {}

  resolveProvider(value?: string | null): PaymentProviderType {
    const configured =
      value?.toUpperCase() ??
      this.configService.get<string>('PAYMENT_PROVIDER_DEFAULT', 'MOCK').toUpperCase();
    return configured === 'ZARINPAL' ? 'ZARINPAL' : 'MOCK';
  }

  private getApiBaseUrl(): string {
    return (
      this.configService.get<string>('BASE_URL') ||
      this.configService.get<string>('API_BASE_URL') ||
      'http://localhost:3000'
    );
  }

  private getZarinpalBaseUrl(): string {
    const sandbox = this.configService.get<string>('ZARINPAL_SANDBOX', 'false') === 'true';
    return sandbox ? 'https://sandbox.zarinpal.com' : 'https://api.zarinpal.com';
  }

  private getZarinpalStartPayUrl(authority: string): string {
    const sandbox = this.configService.get<string>('ZARINPAL_SANDBOX', 'false') === 'true';
    const host = sandbox ? 'https://sandbox.zarinpal.com' : 'https://www.zarinpal.com';
    return `${host}/pg/StartPay/${authority}`;
  }

  async createCheckout(input: {
    provider: PaymentProviderType;
    orderId: string;
    callbackRef: string;
    amountToman: number;
    description: string;
  }): Promise<PaymentCheckoutResult> {
    const callbackUrl = `${this.getApiBaseUrl()}/api/v1/billing/callback?provider=${input.provider}&callbackRef=${encodeURIComponent(input.callbackRef)}`;

    if (input.provider === 'MOCK') {
      const redirectUrl = `${callbackUrl}&Status=OK&Authority=MOCK-${input.orderId}`;
      return {
        redirectUrl,
        providerRef: `MOCK-${input.orderId}`,
        callbackRef: input.callbackRef,
      };
    }

    const merchantId = this.configService.get<string>('ZARINPAL_MERCHANT_ID');
    if (!merchantId) {
      throw new Error('PAYMENT_PROVIDER_NOT_CONFIGURED');
    }

    const baseUrl = this.getZarinpalBaseUrl();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${baseUrl}/pg/v4/payment/request.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          merchant_id: merchantId,
          amount: input.amountToman * 10,
          callback_url: callbackUrl,
          description: input.description,
        }),
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`PAYMENT_PROVIDER_HTTP_${response.status}`);
      }

      const body = (await response.json()) as { data?: { code?: number; authority?: string } };
      const code = body.data?.code;
      const authority = body.data?.authority;

      if (code !== 100 || !authority) {
        this.logger.error(`ZarinPal request failed: ${JSON.stringify(body)}`);
        throw new Error('PAYMENT_PROVIDER_REQUEST_FAILED');
      }

      return {
        redirectUrl: this.getZarinpalStartPayUrl(authority),
        providerRef: authority,
        callbackRef: input.callbackRef,
      };
    } catch (error) {
      clearTimeout(timeout);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('PAYMENT_PROVIDER_TIMEOUT');
      }
      throw error;
    }
  }

  async verifyCheckout(input: {
    provider: PaymentProviderType;
    providerRef: string;
    amountToman: number;
    callbackStatus?: string | null;
  }): Promise<PaymentVerifyResult> {
    if (input.provider === 'MOCK') {
      return {
        paid: (input.callbackStatus ?? '').toUpperCase() === 'OK',
        providerRef: input.providerRef,
      };
    }

    const merchantId = this.configService.get<string>('ZARINPAL_MERCHANT_ID');
    if (!merchantId) {
      throw new Error('PAYMENT_PROVIDER_NOT_CONFIGURED');
    }

    if ((input.callbackStatus ?? '').toUpperCase() !== 'OK') {
      return { paid: false, providerRef: input.providerRef };
    }

    const baseUrl = this.getZarinpalBaseUrl();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${baseUrl}/pg/v4/payment/verify.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          merchant_id: merchantId,
          amount: input.amountToman * 10,
          authority: input.providerRef,
        }),
      });

      clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`PAYMENT_PROVIDER_HTTP_${response.status}`);
      }

      const body = (await response.json()) as { data?: { code?: number; ref_id?: number } };
      const code = body.data?.code;
      const paid = code === 100 || code === 101;

      return { paid, providerRef: input.providerRef };
    } catch (error) {
      clearTimeout(timeout);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('PAYMENT_PROVIDER_TIMEOUT');
      }
      throw error;
    }
  }
}
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RelaySmsProvider } from './relay-sms.provider';

export interface SmsProvider {
  sendOtp(phone: string, otp: string): Promise<void>;
  sendTeamInvite(phone: string, storeName: string, loginUrl: string): Promise<void>;
}

class TestSmsProvider implements SmsProvider {
  async sendOtp(_phone: string, _otp: string): Promise<void> {}

  async sendTeamInvite(_phone: string, _storeName: string, _loginUrl: string): Promise<void> {}
}

class UnavailableSmsProvider implements SmsProvider {
  async sendOtp(_phone: string, _otp: string): Promise<void> {
    throw new ServiceUnavailableException('SMS delivery is not configured');
  }

  async sendTeamInvite(_phone: string, _storeName: string, _loginUrl: string): Promise<void> {
    throw new ServiceUnavailableException('SMS delivery is not configured');
  }
}

@Injectable()
export class SmsService {
  private readonly provider: SmsProvider;

  constructor(private readonly configService: ConfigService) {
    const providerName = this.configService.get<string>('SMS_PROVIDER', 'console');
    this.provider = this.createProvider(providerName);
  }

  async sendOtp(phone: string, otp: string): Promise<void> {
    await this.provider.sendOtp(phone, otp);
  }

  async sendTeamInvite(phone: string, storeName: string, loginUrl: string): Promise<void> {
    await this.provider.sendTeamInvite(phone, storeName, loginUrl);
  }

  private createProvider(name: string): SmsProvider {
    if (this.configService.get('NODE_ENV') === 'test') {
      return new TestSmsProvider();
    }

    if (name === 'kavenegar-relay' && this.configService.get('MC_ISOLATED') === 'true') {
      return new RelaySmsProvider('/pilot-sms/otp.sock');
    }
    return new UnavailableSmsProvider();
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SmsProvider {
  sendOtp(phone: string, otp: string): Promise<void>;
  sendTeamInvite(phone: string, storeName: string, loginUrl: string): Promise<void>;
}

class ConsoleSmsProvider implements SmsProvider {
  constructor(private readonly logger: Logger) {}

  async sendOtp(phone: string, otp: string): Promise<void> {
    this.logger.log(`[SMS] OTP sent to ${phone}`);
    this.logger.debug(`[SMS DEV] OTP for ${phone}: ${otp}`);
  }

  async sendTeamInvite(phone: string, storeName: string, loginUrl: string): Promise<void> {
    this.logger.log(`[SMS] Team invite for ${phone} to join ${storeName}`);
    this.logger.debug(`[SMS DEV] Invite ${phone}: join "${storeName}" at ${loginUrl}`);
  }
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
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
    switch (name) {
      case 'kavenegar':
      case 'melipayamak':
        this.logger.warn(
          `SMS provider "${name}" is not yet implemented — falling back to console provider`,
        );
        return new ConsoleSmsProvider(this.logger);
      case 'console':
      default:
        return new ConsoleSmsProvider(this.logger);
    }
  }
}
import { Injectable, Logger } from '@nestjs/common';

export interface SendOtpMessageInput {
  phone: string;
  code: string;
  expiresAt: Date;
}

export interface SmsProvider {
  sendOtp(input: SendOtpMessageInput): Promise<void>;
}

@Injectable()
export class NoopSmsProvider implements SmsProvider {
  private readonly logger = new Logger(NoopSmsProvider.name);

  sendOtp(input: SendOtpMessageInput): Promise<void> {
    this.logger.log(`OTP delivery skipped by noop provider for ${this.maskPhone(input.phone)}`);
    return Promise.resolve();
  }

  private maskPhone(phone: string): string {
    if (phone.length <= 4) {
      return '****';
    }

    return `${'*'.repeat(Math.max(phone.length - 4, 0))}${phone.slice(-4)}`;
  }
}

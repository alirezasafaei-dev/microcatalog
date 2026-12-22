import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import { request } from 'node:http';
import type { SmsProvider } from './sms.service';

export class RelaySmsProvider implements SmsProvider {
  constructor(private readonly socketPath: string) {}

  async sendOtp(phone: string, otp: string): Promise<void> {
    const payload = JSON.stringify({ phone, otp });
    const status = await new Promise<number>((resolve) => {
      const req = request(
        {
          socketPath: this.socketPath,
          path: '/otp',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          res.resume();
          res.on('error', () => resolve(503));
          res.on('end', () => resolve(res.statusCode ?? 503));
        },
      );
      const timer = setTimeout(() => req.destroy(), 6500);
      req.once('close', () => clearTimeout(timer));
      req.once('error', () => resolve(503));
      req.end(payload);
    });
    if (status === 204) return;
    if (status === 429) throw new HttpException('Please wait before requesting another code', 429);
    throw new ServiceUnavailableException('SMS delivery is unavailable');
  }

  async sendTeamInvite(): Promise<void> {
    throw new ServiceUnavailableException('Team invitation SMS is unavailable');
  }
}

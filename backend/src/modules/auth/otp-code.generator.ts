import { Injectable } from '@nestjs/common';

export interface OtpCodeGenerator {
  generate(): string;
}

@Injectable()
export class RandomOtpCodeGenerator implements OtpCodeGenerator {
  generate(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }
}

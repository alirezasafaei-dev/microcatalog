import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../shared/database/database.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { MeController } from './me.controller';
import { AuthService } from './auth.service';
import { AUTH_CLOCK, OTP_CODE_GENERATOR, SMS_PROVIDER } from './auth.constants';
import { RandomOtpCodeGenerator } from './otp-code.generator';
import { NoopSmsProvider } from './sms.provider';

@Module({
  imports: [DatabaseModule],
  controllers: [AuthController, MeController],
  providers: [
    AuthService,
    AuthGuard,
    RandomOtpCodeGenerator,
    NoopSmsProvider,
    { provide: OTP_CODE_GENERATOR, useExisting: RandomOtpCodeGenerator },
    { provide: SMS_PROVIDER, useExisting: NoopSmsProvider },
    { provide: AUTH_CLOCK, useValue: () => new Date() },
  ],
  exports: [AuthService, AuthGuard],
})
export class AuthModule {}

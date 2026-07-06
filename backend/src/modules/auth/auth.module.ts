import { Module, forwardRef } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard } from './guards/auth.guard';
import { MerchantMemberGuard } from './guards/merchant-member.guard';
import { PlatformAdminGuard } from './guards/platform-admin.guard';
import { SmsService } from '../../shared/services/sms/sms.service';
import { BillingModule } from '../billing/billing.module';
import { TeamModule } from '../team/team.module';

@Module({
  imports: [forwardRef(() => BillingModule), forwardRef(() => TeamModule)],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, MerchantMemberGuard, PlatformAdminGuard, SmsService],
  exports: [AuthService, AuthGuard, MerchantMemberGuard, PlatformAdminGuard],
})
export class AuthModule {}
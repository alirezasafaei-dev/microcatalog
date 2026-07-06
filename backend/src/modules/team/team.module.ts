import { Module, forwardRef } from '@nestjs/common';
import { TeamController, PublicHostController } from './team.controller';
import { TeamService } from './team.service';
import { AuthModule } from '../auth/auth.module';
import { BillingModule } from '../billing/billing.module';
import { SmsService } from '../../shared/services/sms/sms.service';

@Module({
  imports: [forwardRef(() => AuthModule), forwardRef(() => BillingModule)],
  controllers: [TeamController, PublicHostController],
  providers: [TeamService, SmsService],
  exports: [TeamService],
})
export class TeamModule {}
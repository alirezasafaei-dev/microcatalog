import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../shared/database/database.module';
import { AuthModule } from '../auth/auth.module';
import { MerchantService } from './merchant.service';
import { MerchantController, PublicMerchantController } from './merchant.controller';
import { AuditService } from '../../shared/services/audit.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [MerchantController, PublicMerchantController],
  providers: [MerchantService, AuditService],
  exports: [MerchantService],
})
export class MerchantModule {}

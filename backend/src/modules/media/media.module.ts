// path: backend/src/modules/media/media.module.ts
import { Module } from '@nestjs/common';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { DatabaseModule } from '../../shared/database/database.module';
import { AuthModule } from '../auth/auth.module';
import { BillingModule } from '../billing/billing.module';
import { AuditService } from '../../shared/services/audit.service';
import { StorageService } from '../../shared/services/storage/storage.service';

@Module({
  imports: [DatabaseModule, AuthModule, BillingModule],
  controllers: [MediaController],
  providers: [MediaService, AuditService, StorageService],
  exports: [MediaService, StorageService],
})
export class MediaModule {}

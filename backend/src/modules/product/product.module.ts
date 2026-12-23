import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../shared/database/database.module';
import { AuthModule } from '../auth/auth.module';
import { ProductService } from './product.service';
import {
  AdminProductController,
  PublicProductController,
  PublicStoreProductController,
} from './product.controller';
import { AuditService } from '../../shared/services/audit.service';
import { MediaModule } from '../media/media.module';
import { BillingModule } from '../billing/billing.module';

@Module({
  imports: [DatabaseModule, AuthModule, BillingModule, MediaModule],
  controllers: [AdminProductController, PublicProductController, PublicStoreProductController],
  providers: [ProductService, AuditService],
  exports: [ProductService],
})
export class ProductModule {}

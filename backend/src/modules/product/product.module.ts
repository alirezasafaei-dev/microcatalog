import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../shared/database/database.module';
import { AuthModule } from '../auth/auth.module';
import { ProductService } from './product.service';
import { AdminProductController, PublicProductController } from './product.controller';
import { AuditService } from '../../shared/services/audit.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AdminProductController, PublicProductController],
  providers: [ProductService, AuditService],
  exports: [ProductService],
})
export class ProductModule {}

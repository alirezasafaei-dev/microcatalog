import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminOrderController, PublicOrderController } from './order.controller';
import { OrderService } from './order.service';

@Module({
  imports: [AuthModule],
  controllers: [PublicOrderController, AdminOrderController],
  providers: [OrderService],
})
export class OrderModule {}

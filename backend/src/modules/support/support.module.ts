import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SupportService } from './support.service';
import { SupportController, SupportInboxController } from './support.controller';

@Module({
  imports: [AuthModule],
  controllers: [SupportController, SupportInboxController],
  providers: [SupportService],
})
export class SupportModule {}

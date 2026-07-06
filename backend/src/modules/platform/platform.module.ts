import { Module, forwardRef } from '@nestjs/common';
import { PlatformController } from './platform.controller';
import { PlatformService } from './platform.service';
import { AuditService } from '../../shared/services/audit.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [PlatformController],
  providers: [PlatformService, AuditService],
  exports: [PlatformService],
})
export class PlatformModule {}
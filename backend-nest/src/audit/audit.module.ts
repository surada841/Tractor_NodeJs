import { Global, Module } from '@nestjs/common';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';
import { ClientLogController } from './client-log.controller';

@Global()
@Module({
  controllers: [AuditController, ClientLogController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}

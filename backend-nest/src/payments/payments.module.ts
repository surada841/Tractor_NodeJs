import { Module } from '@nestjs/common';
import { ReceiptsModule } from '../receipts/receipts.module';
import { BulkAllocationService } from './bulk-allocation.service';
import { PaymentsController } from './payments.controller';

@Module({
  imports: [ReceiptsModule],
  controllers: [PaymentsController],
  providers: [BulkAllocationService],
  exports: [BulkAllocationService],
})
export class PaymentsModule {}

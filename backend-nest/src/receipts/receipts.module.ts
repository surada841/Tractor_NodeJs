import { Module } from '@nestjs/common';
import { PublicVerifyController } from './public-verify.controller';
import { ReceiptController } from './receipt.controller';
import { ReceiptService } from './receipt.service';

@Module({
  controllers: [ReceiptController, PublicVerifyController],
  providers: [ReceiptService],
  exports: [ReceiptService],
})
export class ReceiptsModule {}

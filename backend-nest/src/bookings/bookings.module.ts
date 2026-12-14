import { Module } from '@nestjs/common';
import { ReceiptsModule } from '../receipts/receipts.module';
import { BookingsController } from './bookings.controller';

@Module({
  imports: [ReceiptsModule],
  controllers: [BookingsController],
})
export class BookingsModule {}

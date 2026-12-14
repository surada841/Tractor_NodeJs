import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { SuperAdminController } from './super-admin.controller';

@Module({
  imports: [SubscriptionsModule],
  controllers: [SuperAdminController],
})
export class SuperAdminModule {}

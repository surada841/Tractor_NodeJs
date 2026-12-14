import { Module } from '@nestjs/common';
import { BusinessSettingsController, PlatformSupportController } from './settings.controller';

@Module({
  controllers: [BusinessSettingsController, PlatformSupportController],
})
export class SettingsModule {}

import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { VaartixOtpService } from './vaartix-otp.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, VaartixOtpService],
  exports: [AuthService, VaartixOtpService],
})
export class AuthModule {}

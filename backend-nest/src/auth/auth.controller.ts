import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsUUID, Matches } from 'class-validator';
import { Request } from 'express';
import { CurrentUser } from '../common/current-user.decorator';
import { IsNotBlank } from '../common/validators';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';
import { AuthResponse, AuthService, OtpSentResponse, UserDto } from './auth.service';

class LoginRequest {
  @IsNotBlank()
  @IsEmail()
  identifier!: string;

  @IsNotBlank()
  password!: string;
}

class RegisterRequest {
  @IsNotBlank()
  fullName!: string;

  @IsOptional()
  businessName?: string;

  @IsNotBlank()
  @Matches(/^\d{10}$/, { message: 'mobile must be a 10-digit number' })
  mobile!: string;

  @IsNotBlank()
  @IsEmail()
  email!: string;

  @IsNotBlank()
  password!: string;
}

class VerifyRequest {
  @IsUUID()
  verificationId!: string;

  @IsNotBlank()
  otp!: string;
}

class ForgotRequest {
  @IsNotBlank()
  @IsEmail()
  email!: string;
}

class ResetRequest {
  @IsUUID()
  verificationId!: string;

  @IsNotBlank()
  otp!: string;

  @IsNotBlank()
  newPassword!: string;
}

class ChangePasswordRequest {
  @IsNotBlank()
  currentPassword!: string;

  @IsNotBlank()
  newPassword!: string;

  @IsOptional()
  @IsUUID()
  verificationId?: string;

  @IsOptional()
  otp?: string;
}

@ApiTags('Auth')
@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly tenantGuard: TenantGuardService,
  ) {}

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: CurrentPrincipal): Promise<UserDto> {
    const p = await this.tenantGuard.requireAuthenticated(user);
    return {
      id: p.userId,
      name: p.name,
      role: p.role,
      status: 'ACTIVE',
      email: p.email,
      mobile: '',
      businessId: p.businessId,
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() req: LoginRequest, @Req() httpReq: Request): Promise<AuthResponse> {
    return this.authService.login(req.identifier, req.password, httpReq.ip || '');
  }

  @Post('register')
  @HttpCode(HttpStatus.OK)
  register(@Body() req: RegisterRequest, @Req() httpReq: Request): Promise<OtpSentResponse> {
    return this.authService.startRegister(
      req.fullName,
      req.businessName,
      req.mobile,
      req.email,
      req.password,
      httpReq.ip || '',
    );
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  verify(@Body() req: VerifyRequest, @Req() httpReq: Request): Promise<AuthResponse> {
    return this.authService.verifyRegister(req.verificationId, req.otp, httpReq.ip || '');
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgot(@Body() req: ForgotRequest): Promise<OtpSentResponse> {
    return this.authService.startForgotPassword(req.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async reset(@Body() req: ResetRequest, @Req() httpReq: Request): Promise<{ message: string }> {
    await this.authService.resetPassword(req.verificationId, req.otp, req.newPassword, httpReq.ip || '');
    return { message: 'Password updated successfully.' };
  }

  @Post('change-password/otp')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async changePasswordOtp(@CurrentUser() user: CurrentPrincipal): Promise<OtpSentResponse> {
    const p = await this.tenantGuard.requireAuthenticated(user);
    return this.authService.startChangePasswordOtp(p);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @CurrentUser() user: CurrentPrincipal,
    @Body() req: ChangePasswordRequest,
    @Req() httpReq: Request,
  ): Promise<{ message: string }> {
    const p = await this.tenantGuard.requireAuthenticated(user);
    await this.authService.changePassword(
      p,
      req.currentPassword,
      req.newPassword,
      req.verificationId,
      req.otp,
      httpReq.ip || '',
    );
    return { message: 'Password changed successfully.' };
  }
}

import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { ApiException } from '../common/api.exception';
import { addDaysDateOnly, formatDateOnly, parseDateOnly, todayDateString } from '../common/date.util';
import { loadAppConfig } from '../config/app.config';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { VaartixOtpService } from './vaartix-otp.service';

const MAX_OTP_ATTEMPTS = 5;

export interface UserDto {
  id: string;
  name: string;
  role: string;
  status: string;
  email: string;
  mobile: string;
  businessId: string | null;
}

export interface AuthResponse {
  accessToken: string;
  user: UserDto;
}

export interface OtpSentResponse {
  verificationId: string;
  email: string;
  provider: string;
}

@Injectable()
export class AuthService {
  private readonly minPasswordLength: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly otpService: VaartixOtpService,
    private readonly auditService: AuditService,
  ) {
    this.minPasswordLength = loadAppConfig().password.minLength;
  }

  private issueToken(
    userId: string,
    role: string,
    businessId: string | null,
    email: string | null,
    name: string | null,
  ): string {
    const payload: Record<string, string> = {
      sub: userId,
      role,
      email: email ?? '',
      name: name ?? '',
    };
    if (businessId) {
      payload.businessId = businessId;
    }
    return this.jwtService.sign(payload);
  }

  async login(identifier: string, password: string, ip: string): Promise<AuthResponse> {
    const email = identifier.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      await this.auditService.recordIndependent(
        user?.id ?? null,
        user?.role ?? 'ANONYMOUS',
        null,
        'LOGIN_FAILED',
        'SESSION',
        user?.id ?? null,
        `Failed login attempt for ${email}`,
        ip,
        'FAILURE',
        'INVALID_CREDENTIALS',
      );
      throw ApiException.unauthorized('Invalid email or password.');
    }

    let businessId: string | null = null;
    if (user.role === 'BUSINESS_OWNER') {
      const biz = await this.prisma.business.findUnique({ where: { ownerUserId: user.id } });
      businessId = biz?.id ?? null;
      const todayStr = todayDateString();
      const sub = biz
        ? await this.prisma.businessSubscription.findFirst({
            where: { businessId: biz.id },
            orderBy: { expiresAt: 'desc' },
          })
        : null;
      const expired = !sub || sub.status !== 'ACTIVE' || formatDateOnly(sub.expiresAt) < todayStr;
      if (user.status !== 'ACTIVE' || !biz || biz.status !== 'ACTIVE' || expired) {
        await this.auditService.recordIndependent(
          user.id,
          user.role,
          businessId,
          'LOGIN_BLOCKED_INACTIVE',
          'SESSION',
          user.id,
          null,
          ip,
          'DENIED',
          'USER_DEACTIVATED',
        );
        throw ApiException.forbidden('USER_DEACTIVATED', 'User deactivated');
      }
    } else if (user.status !== 'ACTIVE') {
      await this.auditService.recordIndependent(
        user.id,
        user.role,
        null,
        'LOGIN_BLOCKED_INACTIVE',
        'SESSION',
        user.id,
        null,
        ip,
        'DENIED',
        'USER_DEACTIVATED',
      );
      throw ApiException.forbidden('USER_DEACTIVATED', 'User deactivated');
    }

    const token = this.issueToken(user.id, user.role, businessId, user.email, user.name);
    await this.auditService.record(
      user.id,
      user.role,
      businessId,
      'LOGIN_SUCCESS',
      'SESSION',
      user.id,
      `Signed in as ${user.name} (${user.email ?? ''})`,
      ip,
      'SUCCESS',
      null,
    );

    return {
      accessToken: token,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        status: user.status,
        email: user.email ?? '',
        mobile: user.mobile,
        businessId,
      },
    };
  }

  async startRegister(
    fullName: string,
    businessName: string | undefined,
    mobile: string,
    email: string,
    password: string,
    ip: string,
  ): Promise<OtpSentResponse> {
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    if (ps && !ps.allowSelfRegistration) {
      throw ApiException.forbidden('REGISTRATION_DISABLED', 'Self-registration is currently disabled.');
    }
    this.validatePassword(password);
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = mobile.trim();

    const existingEmail = await this.prisma.user.findFirst({
      where: { email: { equals: cleanEmail, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingEmail) {
      throw ApiException.conflict('An account with this email already exists.');
    }
    const existingMobile = await this.prisma.user.findUnique({
      where: { mobile: cleanMobile },
      select: { id: true },
    });
    if (existingMobile) {
      throw ApiException.conflict('An account with this mobile number already exists.');
    }

    const otp = this.generateOtp();
    const rv = await this.prisma.registrationVerification.create({
      data: {
        purpose: 'REGISTER',
        fullName: fullName.trim(),
        businessName: businessName?.trim() ? businessName.trim() : `${fullName.trim()} Tractors`,
        mobile: cleanMobile,
        email: cleanEmail,
        passwordHash: await bcrypt.hash(password, 10),
        otpHash: await bcrypt.hash(otp, 10),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    await this.otpService.sendOtp(cleanEmail, otp, 'Account Registration');
    await this.auditService.record(null, 'ANONYMOUS', null, 'REGISTER_OTP_SENT', 'USER', rv.id, null, ip, 'SUCCESS', null);
    return {
      verificationId: rv.id,
      email: cleanEmail,
      provider: 'Vaartix Email OTP',
    };
  }

  async verifyRegister(verificationId: string, otp: string, ip: string): Promise<AuthResponse> {
    const rv = await this.requireValidOtp(verificationId, 'REGISTER', otp);
    const today = parseDateOnly(todayDateString());

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: rv.fullName,
          role: 'BUSINESS_OWNER',
          status: 'ACTIVE',
          email: rv.email,
          mobile: rv.mobile,
          passwordHash: rv.passwordHash,
        },
      });

      const biz = await tx.business.create({
        data: {
          ownerUserId: user.id,
          status: 'ACTIVE',
          registeredAt: today,
        },
      });

      await tx.businessSettings.create({
        data: {
          businessId: biz.id,
          businessName: rv.businessName,
          ownerName: user.name,
          mobile: user.mobile,
          email: user.email,
          currency: 'INR',
        },
      });

      await tx.businessSubscription.create({
        data: {
          businessId: biz.id,
          planCode: '1M',
          amountInr: 0,
          status: 'ACTIVE',
          startsAt: today,
          expiresAt: addDaysDateOnly(today, 30),
          razorpayPaymentId: 'FREE_TRIAL',
        },
      });

      await tx.registrationVerification.delete({ where: { id: rv.id } });
      await this.auditService.record(
        user.id,
        user.role,
        biz.id,
        'REGISTER_VERIFIED',
        'BUSINESS',
        biz.id,
        null,
        ip,
        'SUCCESS',
        null,
        tx,
      );

      return { user, biz };
    });

    const token = this.issueToken(
      result.user.id,
      result.user.role,
      result.biz.id,
      result.user.email,
      result.user.name,
    );
    return {
      accessToken: token,
      user: {
        id: result.user.id,
        name: result.user.name,
        role: result.user.role,
        status: result.user.status,
        email: result.user.email ?? '',
        mobile: result.user.mobile,
        businessId: result.biz.id,
      },
    };
  }

  async startForgotPassword(email: string): Promise<OtpSentResponse> {
    const cleanEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: cleanEmail, mode: 'insensitive' } },
    });
    if (!user) {
      throw ApiException.notFound('No account found with that registered email.');
    }

    const otp = this.generateOtp();
    const rv = await this.prisma.registrationVerification.create({
      data: {
        purpose: 'FORGOT_PASSWORD',
        email: cleanEmail,
        otpHash: await bcrypt.hash(otp, 10),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    await this.otpService.sendOtp(cleanEmail, otp, 'Password Reset');
    return {
      verificationId: rv.id,
      email: user.email ?? cleanEmail,
      provider: 'Vaartix Email OTP',
    };
  }

  async resetPassword(verificationId: string, otp: string, newPassword: string, ip: string): Promise<void> {
    this.validatePassword(newPassword);
    const rv = await this.requireValidOtp(verificationId, 'FORGOT_PASSWORD', otp);
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: rv.email, mode: 'insensitive' } },
    });
    if (!user) {
      throw ApiException.notFound('Account not found.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.registrationVerification.delete({ where: { id: rv.id } });
      await this.auditService.record(
        user.id,
        user.role,
        null,
        'PASSWORD_RESET',
        'USER',
        user.id,
        `Password reset via Email OTP for ${user.email ?? ''}`,
        ip,
        'SUCCESS',
        null,
        tx,
      );
    });
  }

  async startChangePasswordOtp(p: CurrentPrincipal): Promise<OtpSentResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: p.userId } });
    if (!user || !user.email) {
      throw ApiException.notFound('Account not found.');
    }
    const otp = this.generateOtp();
    const rv = await this.prisma.registrationVerification.create({
      data: {
        purpose: 'CHANGE_PASSWORD',
        email: user.email,
        otpHash: await bcrypt.hash(otp, 10),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    await this.otpService.sendOtp(user.email, otp, 'Change Password');
    return {
      verificationId: rv.id,
      email: user.email,
      provider: 'Vaartix Email OTP',
    };
  }

  async changePassword(
    p: CurrentPrincipal,
    currentPassword: string,
    newPassword: string,
    verificationId: string | undefined,
    otp: string | undefined,
    ip: string,
  ): Promise<void> {
    this.validatePassword(newPassword);
    const user = await this.prisma.user.findUnique({ where: { id: p.userId } });
    if (!user) {
      throw ApiException.notFound('Account not found.');
    }
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw ApiException.unprocessable('Current password is incorrect.');
    }
    if (!verificationId || !otp || otp.trim() === '') {
      throw ApiException.unprocessable('Email OTP verification is required to change password.');
    }
    const rv = await this.requireValidOtp(verificationId, 'CHANGE_PASSWORD', otp);
    if (!user.email || rv.email.toLowerCase() !== user.email.toLowerCase()) {
      throw ApiException.forbidden('OTP_MISMATCH', 'OTP does not match authenticated user.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.registrationVerification.delete({ where: { id: rv.id } });
      await this.auditService.record(
        user.id,
        user.role,
        p.businessId,
        'PASSWORD_CHANGED',
        'USER',
        user.id,
        `Password changed by ${user.email ?? ''}`,
        ip,
        'SUCCESS',
        null,
        tx,
      );
    });
  }

  private async requireValidOtp(id: string, expectedPurpose: string, otp: string) {
    const rv = await this.prisma.registrationVerification.findUnique({ where: { id } });
    if (!rv) {
      throw ApiException.unprocessable('OTP verification record not found or expired.');
    }
    if (rv.purpose !== expectedPurpose) {
      throw ApiException.unprocessable('Invalid OTP verification purpose.');
    }
    if (rv.expiresAt.getTime() < Date.now()) {
      await this.prisma.registrationVerification.delete({ where: { id: rv.id } });
      throw ApiException.unprocessable('OTP has expired. Please request a new code.');
    }
    if (rv.attempts >= MAX_OTP_ATTEMPTS) {
      await this.prisma.registrationVerification.delete({ where: { id: rv.id } });
      throw ApiException.unprocessable('Maximum OTP verification attempts exceeded.');
    }
    if (!(await bcrypt.compare(otp.trim(), rv.otpHash))) {
      await this.prisma.registrationVerification.update({
        where: { id: rv.id },
        data: { attempts: rv.attempts + 1 },
      });
      throw ApiException.unprocessable('Invalid OTP code.');
    }
    return rv;
  }

  private validatePassword(password: string): void {
    if (!password || password.trim().length < this.minPasswordLength) {
      throw ApiException.unprocessable(`Password must be at least ${this.minPasswordLength} characters.`);
    }
  }

  private generateOtp(): string {
    return String(randomInt(0, 1_000_000)).padStart(6, '0');
  }
}

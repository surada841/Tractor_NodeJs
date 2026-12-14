import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as bcrypt from 'bcryptjs';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEmail, IsInt, IsNumber, IsOptional, Matches, ValidateNested } from 'class-validator';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { addDaysDateOnly, formatDateOnly, parseDateOnly, todayDateString, toMoneyNumber } from '../common/date.util';
import { IsNotBlank } from '../common/validators';
import { loadAppConfig } from '../config/app.config';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';
import { SubscriptionService } from '../subscriptions/subscription.service';

class CreateOwnerRequest {
  @IsNotBlank()
  name!: string;

  @IsNotBlank()
  businessName!: string;

  @IsNotBlank()
  @Matches(/^\d{10}$/, { message: 'mobile must be a 10-digit number' })
  mobile!: string;

  @IsNotBlank()
  @IsEmail()
  email!: string;

  @IsNotBlank()
  password!: string;

  @IsOptional()
  address?: string;
}

class AdminResetPasswordRequest {
  @IsNotBlank()
  newPassword!: string;
}

class OwnerModulesRequest {
  @IsOptional()
  @IsArray()
  ownerAllowedModules?: string[];
}

class ChangePlanRequest {
  @IsNotBlank()
  planCode!: string;

  @IsOptional()
  expiresAt?: string;
}

class ExtendRequest {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  addDays?: number;

  @IsOptional()
  expiresAt?: string;
}

class PlanUpdateInput {
  @IsOptional()
  code?: string;

  @IsOptional()
  label?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  durationDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  amountInr?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class UpdatePlatformSettingsRequest {
  @IsOptional()
  platformName?: string;

  @IsOptional()
  supportEmail?: string;

  @IsOptional()
  supportPhone?: string;

  @IsOptional()
  @IsBoolean()
  allowSelfRegistration?: boolean;

  @IsOptional()
  razorpayKeyId?: string;

  @IsOptional()
  razorpayAccountName?: string;

  @IsOptional()
  vaartixSenderEmail?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlanUpdateInput)
  subscriptionPlans?: PlanUpdateInput[];
}

@ApiTags('Super Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/super-admin')
export class SuperAdminController {
  private readonly minPasswordLength: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionService: SubscriptionService,
    private readonly tenantGuard: TenantGuardService,
    private readonly auditService: AuditService,
  ) {
    this.minPasswordLength = loadAppConfig().password.minLength;
  }

  @Get('dashboard')
  async dashboard(@CurrentUser() user: CurrentPrincipal) {
    await this.tenantGuard.requireSuperAdmin(user);
    const all = await this.prisma.business.findMany({ select: { status: true } });
    const active = all.filter((b) => b.status === 'ACTIVE').length;
    return {
      totalBusinesses: all.length,
      activeBusinesses: active,
      inactiveBusinesses: all.length - active,
    };
  }

  @Get('businesses')
  async listBusinesses(@CurrentUser() user: CurrentPrincipal) {
    await this.tenantGuard.requireSuperAdmin(user);
    const businesses = await this.prisma.business.findMany();
    return Promise.all(
      businesses.map(async (b) => {
        const [s, sub] = await Promise.all([
          this.prisma.businessSettings.findUnique({ where: { businessId: b.id } }),
          this.prisma.businessSubscription.findFirst({
            where: { businessId: b.id },
            orderBy: { expiresAt: 'desc' },
          }),
        ]);
        return {
          id: b.id,
          status: b.status,
          registeredAt: formatDateOnly(b.registeredAt),
          settings: s ?? {},
          subscription: sub
            ? {
                ...sub,
                amountInr: toMoneyNumber(sub.amountInr),
                startsAt: formatDateOnly(sub.startsAt),
                expiresAt: formatDateOnly(sub.expiresAt),
              }
            : {},
        };
      }),
    );
  }

  @Get('businesses/:businessId')
  async getBusiness(
    @CurrentUser() user: CurrentPrincipal,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Req() httpReq: Request,
  ) {
    const admin = await this.tenantGuard.requireSuperAdmin(user);
    const b = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!b) throw ApiException.notFound('Business not found.');

    const [s, subs] = await Promise.all([
      this.prisma.businessSettings.findUnique({ where: { businessId } }),
      this.prisma.businessSubscription.findMany({
        where: { businessId },
        orderBy: { startsAt: 'desc' },
      }),
    ]);

    await this.auditService.record(
      admin.userId,
      admin.role,
      businessId,
      'SUPER_ADMIN_BUSINESS_VIEW',
      'BUSINESS',
      businessId,
      null,
      httpReq.ip || '',
      'SUCCESS',
      null,
    );

    return {
      business: { ...b, registeredAt: formatDateOnly(b.registeredAt) },
      settings: s ?? {},
      subscriptionHistory: subs.map((sub) => ({
        ...sub,
        amountInr: toMoneyNumber(sub.amountInr),
        startsAt: formatDateOnly(sub.startsAt),
        expiresAt: formatDateOnly(sub.expiresAt),
      })),
    };
  }

  @Post('businesses/:businessId/activate')
  @HttpCode(HttpStatus.OK)
  activate(
    @CurrentUser() user: CurrentPrincipal,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Req() httpReq: Request,
  ) {
    return this.toggleBusiness(user, businessId, 'ACTIVE', httpReq);
  }

  @Post('businesses/:businessId/deactivate')
  @HttpCode(HttpStatus.OK)
  deactivate(
    @CurrentUser() user: CurrentPrincipal,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Req() httpReq: Request,
  ) {
    return this.toggleBusiness(user, businessId, 'INACTIVE', httpReq);
  }

  @Post('users')
  @HttpCode(HttpStatus.CREATED)
  async createOwnerDirectly(
    @CurrentUser() user: CurrentPrincipal,
    @Body() req: CreateOwnerRequest,
    @Req() httpReq: Request,
  ) {
    const admin = await this.tenantGuard.requireSuperAdmin(user);
    if (req.password.trim().length < this.minPasswordLength) {
      throw ApiException.unprocessable(`Password must be at least ${this.minPasswordLength} characters.`);
    }
    const email = req.email.trim().toLowerCase();
    const mobile = req.mobile.trim();

    if (await this.prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } })) {
      throw ApiException.conflict('Email already registered.');
    }
    if (await this.prisma.user.findUnique({ where: { mobile } })) {
      throw ApiException.conflict('Mobile already registered.');
    }

    const passwordHash = await bcrypt.hash(req.password, 10);
    const today = parseDateOnly(todayDateString());

    return this.prisma.$transaction(async (tx) => {
      const owner = await tx.user.create({
        data: {
          name: req.name.trim(),
          role: 'BUSINESS_OWNER',
          status: 'ACTIVE',
          email,
          mobile,
          passwordHash,
        },
      });

      const biz = await tx.business.create({
        data: {
          ownerUserId: owner.id,
          status: 'ACTIVE',
          registeredAt: today,
        },
      });

      await tx.businessSettings.create({
        data: {
          businessId: biz.id,
          businessName: req.businessName.trim(),
          ownerName: owner.name,
          mobile: owner.mobile,
          email: owner.email,
          address: req.address ?? null,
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
          razorpayPaymentId: 'ADMIN_FREE_TRIAL',
        },
      });

      await this.auditService.record(
        admin.userId,
        admin.role,
        biz.id,
        'CREATE',
        'USER',
        owner.id,
        null,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );

      return {
        userId: owner.id,
        businessId: biz.id,
        email: owner.email,
        status: owner.status,
      };
    });
  }

  @Post('users/:userId/reset-password')
  @HttpCode(HttpStatus.OK)
  async resetOwnerPassword(
    @CurrentUser() user: CurrentPrincipal,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() req: AdminResetPasswordRequest,
    @Req() httpReq: Request,
  ) {
    const admin = await this.tenantGuard.requireSuperAdmin(user);
    if (req.newPassword.trim().length < this.minPasswordLength) {
      throw ApiException.unprocessable(`Password must be at least ${this.minPasswordLength} characters.`);
    }
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw ApiException.notFound('User not found.');

    const passwordHash = await bcrypt.hash(req.newPassword, 10);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await this.auditService.record(
        admin.userId,
        admin.role,
        null,
        'PASSWORD_RESET',
        'USER',
        userId,
        null,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
    });
    return { message: 'Owner password reset successfully.' };
  }

  @Get('owner-modules')
  async getOwnerModules(@CurrentUser() user: CurrentPrincipal) {
    await this.tenantGuard.requireSuperAdmin(user);
    const rows = await this.prisma.ownerModuleAccess.findMany({ where: { isEnabled: true } });
    return rows.map((r) => r.moduleKey);
  }

  @Put('owner-modules')
  async updateOwnerModules(@CurrentUser() user: CurrentPrincipal, @Body() req: OwnerModulesRequest) {
    await this.tenantGuard.requireSuperAdmin(user);
    const allowed = req.ownerAllowedModules ?? [];
    const all = await this.prisma.ownerModuleAccess.findMany();
    await this.prisma.$transaction(async (tx) => {
      for (const row of all) {
        await tx.ownerModuleAccess.update({
          where: { moduleKey: row.moduleKey },
          data: { isEnabled: req.ownerAllowedModules === undefined || allowed.includes(row.moduleKey) },
        });
      }
    });
    const enabled = await this.prisma.ownerModuleAccess.findMany({ where: { isEnabled: true } });
    return enabled.map((r) => r.moduleKey);
  }

  @Post('subscriptions/:businessId/change-plan')
  @HttpCode(HttpStatus.OK)
  async changePlan(
    @CurrentUser() user: CurrentPrincipal,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Body() req: ChangePlanRequest,
  ) {
    await this.tenantGuard.requireSuperAdmin(user);
    const saved = await this.subscriptionService.activatePlan(
      businessId,
      req.planCode,
      'ADMIN',
      'ADMIN_MANUAL',
      req.expiresAt,
    );
    return {
      ...saved,
      amountInr: toMoneyNumber(saved.amountInr),
      startsAt: formatDateOnly(saved.startsAt),
      expiresAt: formatDateOnly(saved.expiresAt),
    };
  }

  @Post('subscriptions/:businessId/extend')
  @HttpCode(HttpStatus.OK)
  async extend(
    @CurrentUser() user: CurrentPrincipal,
    @Param('businessId', ParseUUIDPipe) businessId: string,
    @Body() req: ExtendRequest,
  ) {
    await this.tenantGuard.requireSuperAdmin(user);
    const saved = await this.subscriptionService.extendSubscription(businessId, req.addDays, req.expiresAt);
    return {
      ...saved,
      amountInr: toMoneyNumber(saved.amountInr),
      startsAt: formatDateOnly(saved.startsAt),
      expiresAt: formatDateOnly(saved.expiresAt),
    };
  }

  @Post('subscriptions/run-expiry-sweep')
  @HttpCode(HttpStatus.OK)
  async runExpirySweep(@CurrentUser() user: CurrentPrincipal) {
    await this.tenantGuard.requireSuperAdmin(user);
    const deactivatedCount = await this.subscriptionService.runExpirySweep();
    return { deactivatedCount };
  }

  @Get('settings')
  async getSettings(@CurrentUser() user: CurrentPrincipal) {
    await this.tenantGuard.requireSuperAdmin(user);
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    if (!ps) throw ApiException.notFound('Platform settings not found.');
    return ps;
  }

  @Put('settings')
  async updateSettings(@CurrentUser() user: CurrentPrincipal, @Body() req: UpdatePlatformSettingsRequest) {
    await this.tenantGuard.requireSuperAdmin(user);
    return this.prisma.$transaction(async (tx) => {
      const ps = await tx.platformSettings.findUnique({ where: { id: 1 } });
      if (!ps) throw ApiException.notFound('Platform settings not found.');

      const updated = await tx.platformSettings.update({
        where: { id: 1 },
        data: {
          ...(req.platformName !== undefined ? { platformName: req.platformName.trim() } : {}),
          ...(req.supportEmail !== undefined ? { supportEmail: req.supportEmail.trim() } : {}),
          ...(req.supportPhone !== undefined ? { supportPhone: req.supportPhone.trim() } : {}),
          ...(req.allowSelfRegistration !== undefined
            ? { allowSelfRegistration: req.allowSelfRegistration }
            : {}),
          ...(req.razorpayKeyId !== undefined ? { razorpayKeyId: req.razorpayKeyId.trim() } : {}),
          ...(req.razorpayAccountName !== undefined
            ? { razorpayAccountName: req.razorpayAccountName.trim() }
            : {}),
          ...(req.vaartixSenderEmail !== undefined ? { vaartixSenderEmail: req.vaartixSenderEmail.trim() } : {}),
        },
      });

      if (req.subscriptionPlans) {
        for (const pIn of req.subscriptionPlans) {
          if (!pIn.code) continue;
          const plan = await tx.subscriptionPlan.findUnique({ where: { code: pIn.code.toUpperCase() } });
          if (plan) {
            await tx.subscriptionPlan.update({
              where: { code: plan.code },
              data: {
                ...(pIn.label && pIn.label.trim() ? { label: pIn.label.trim() } : {}),
                ...(pIn.durationDays && pIn.durationDays > 0 ? { durationDays: pIn.durationDays } : {}),
                ...(pIn.amountInr && pIn.amountInr > 0 ? { amountInr: pIn.amountInr.toFixed(2) } : {}),
                ...(pIn.isActive !== undefined ? { isActive: pIn.isActive } : {}),
              },
            });
          }
        }
      }

      return updated;
    });
  }

  private async toggleBusiness(
    user: CurrentPrincipal,
    businessId: string,
    status: 'ACTIVE' | 'INACTIVE',
    httpReq: Request,
  ) {
    const admin = await this.tenantGuard.requireSuperAdmin(user);
    return this.prisma.$transaction(async (tx) => {
      const biz = await tx.business.findUnique({ where: { id: businessId } });
      if (!biz) throw ApiException.notFound('Business not found.');
      const oldStatus = biz.status;
      const updated = await tx.business.update({
        where: { id: businessId },
        data: { status },
      });
      await tx.user.update({
        where: { id: biz.ownerUserId },
        data: { status },
      });
      await this.auditService.record(
        admin.userId,
        admin.role,
        businessId,
        status === 'ACTIVE' ? 'ACTIVATE' : 'DEACTIVATE',
        'BUSINESS',
        businessId,
        `{"status":{"old":"${oldStatus}","new":"${status}"}}`,
        httpReq.ip || '',
        'SUCCESS',
        null,
        tx,
      );
      return {
        ...updated,
        registeredAt: formatDateOnly(updated.registeredAt),
      };
    });
  }
}

import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import axios from 'axios';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { daysBetweenDateOnly, formatDateOnly, parseDateOnly, todayDateString, toDecimal, toMoneyNumber } from '../common/date.util';
import { IsNotBlank } from '../common/validators';
import { loadAppConfig } from '../config/app.config';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';
import { SubscriptionService } from './subscription.service';

class CheckoutRequest {
  @IsNotBlank()
  planCode!: string;
}

class VerifyPaymentRequest {
  @IsNotBlank()
  planCode!: string;

  @IsNotBlank()
  razorpayOrderId!: string;

  @IsNotBlank()
  razorpayPaymentId!: string;

  @IsNotBlank()
  razorpaySignature!: string;
}

function serializeSubscription(sub: {
  id: string;
  businessId: string;
  planCode: string;
  amountInr: { toString(): string };
  status: string;
  startsAt: Date;
  expiresAt: Date;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
}) {
  return {
    id: sub.id,
    businessId: sub.businessId,
    planCode: sub.planCode,
    amountInr: toMoneyNumber(sub.amountInr),
    status: sub.status,
    startsAt: formatDateOnly(sub.startsAt),
    expiresAt: formatDateOnly(sub.expiresAt),
    razorpayOrderId: sub.razorpayOrderId,
    razorpayPaymentId: sub.razorpayPaymentId,
  };
}

@ApiTags('Subscriptions')
@Controller('api/subscriptions')
export class SubscriptionController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly prisma: PrismaService,
    private readonly tenantGuard: TenantGuardService,
  ) {}

  @Get('plans')
  async plans() {
    const rows = await this.subscriptionService.listPlans();
    return rows.map((p) => ({
      code: p.code,
      label: p.label,
      durationDays: p.durationDays,
      amountInr: toMoneyNumber(p.amountInr),
      isActive: p.isActive,
    }));
  }

  @Get('current')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async current(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'subscription');
    const todayStr = todayDateString();
    const today = parseDateOnly(todayStr);

    const cur = await this.prisma.businessSubscription.findFirst({
      where: { businessId: p.businessId! },
      orderBy: { expiresAt: 'desc' },
    });
    const history = await this.prisma.businessSubscription.findMany({
      where: { businessId: p.businessId! },
      orderBy: { startsAt: 'desc' },
    });

    const daysRemaining =
      cur && cur.status === 'ACTIVE' && formatDateOnly(cur.expiresAt) >= todayStr
        ? daysBetweenDateOnly(today, parseDateOnly(cur.expiresAt))
        : 0;

    return {
      current: cur ? serializeSubscription(cur) : null,
      daysRemaining,
      history: history.map(serializeSubscription),
    };
  }

  @Post('checkout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async checkout(@CurrentUser() user: CurrentPrincipal, @Body() req: CheckoutRequest) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'subscription');
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: req.planCode.trim().toUpperCase() },
    });
    if (!plan) throw ApiException.notFound('Plan not found.');

    const cfg = loadAppConfig().razorpay;
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    const activeKeyId = cfg.keyId.trim() || ps?.razorpayKeyId?.trim() || '';
    if (!activeKeyId || !cfg.keySecret.trim()) {
      throw ApiException.forbidden('RAZORPAY_NOT_CONFIGURED', 'Razorpay API keys are not configured on the server.');
    }

    const amountPaise = Number(toDecimal(plan.amountInr).times(100).toFixed(0));
    const receipt = `sub_${plan.code}_${Date.now()}`;
    const basicAuth = Buffer.from(`${activeKeyId}:${cfg.keySecret.trim()}`, 'utf8').toString('base64');

    const { data: rzpOrder } = await axios.post<{ id?: string }>(
      'https://api.razorpay.com/v1/orders',
      {
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: { businessId: p.businessId!, planCode: plan.code },
      },
      {
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/json',
        },
        timeout: 15_000,
      },
    );

    const orderId = rzpOrder?.id;
    if (!orderId) {
      throw ApiException.badRequest('Failed to create Razorpay order.');
    }

    return {
      orderId,
      planCode: plan.code,
      amountPaise,
      currency: 'INR',
      razorpayKeyId: activeKeyId,
    };
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async verify(@CurrentUser() user: CurrentPrincipal, @Body() req: VerifyPaymentRequest) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'subscription');
    this.subscriptionService.verifyRazorpaySignature(
      req.razorpayOrderId,
      req.razorpayPaymentId,
      req.razorpaySignature,
    );
    const saved = await this.subscriptionService.activatePlan(
      p.businessId!,
      req.planCode,
      req.razorpayOrderId,
      req.razorpayPaymentId,
    );
    return serializeSubscription(saved);
  }
}

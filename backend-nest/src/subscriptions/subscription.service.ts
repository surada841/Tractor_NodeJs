import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { createHmac, timingSafeEqual } from 'crypto';
import { ApiException } from '../common/api.exception';
import { addDaysDateOnly, daysBetweenDateOnly, formatDateOnly, parseDateOnly, todayDateString } from '../common/date.util';
import { loadAppConfig } from '../config/app.config';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(private readonly prisma: PrismaService) {}

  listPlans() {
    return this.prisma.subscriptionPlan.findMany({
      orderBy: { durationDays: 'asc' },
    });
  }

  async activatePlan(
    businessId: string,
    planCode: string,
    orderId: string,
    paymentId: string,
    explicitExpiresAt?: string,
  ) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: planCode.toUpperCase() },
    });
    if (!plan) {
      throw ApiException.notFound(`Subscription plan not found: ${planCode}`);
    }

    const todayStr = todayDateString();
    const today = parseDateOnly(todayStr);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.businessSubscription.findFirst({
        where: { businessId },
        orderBy: { expiresAt: 'desc' },
      });

      let remainingDays = 0;
      if (current && current.status === 'ACTIVE' && formatDateOnly(current.expiresAt) >= todayStr) {
        remainingDays = daysBetweenDateOnly(today, parseDateOnly(current.expiresAt));
        await tx.businessSubscription.update({
          where: { id: current.id },
          data: { status: 'EXPIRED' },
        });
      }

      const expiresAt = explicitExpiresAt
        ? parseDateOnly(explicitExpiresAt)
        : addDaysDateOnly(today, plan.durationDays + remainingDays);
      const isActive = formatDateOnly(expiresAt) >= todayStr;

      const next = await tx.businessSubscription.create({
        data: {
          businessId,
          planCode: plan.code,
          amountInr: plan.amountInr,
          status: isActive ? 'ACTIVE' : 'EXPIRED',
          startsAt: today,
          expiresAt,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
        },
      });

      await this.syncBusinessAndOwnerStatus(tx, businessId, isActive);
      return next;
    });
  }

  async extendSubscription(businessId: string, addDays?: number, explicitExpiresAt?: string) {
    const todayStr = todayDateString();
    const today = parseDateOnly(todayStr);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.businessSubscription.findFirst({
        where: { businessId },
        orderBy: { expiresAt: 'desc' },
      });
      if (!current) {
        throw ApiException.notFound('No subscription found for business.');
      }

      let newExpiry: Date;
      if (explicitExpiresAt) {
        newExpiry = parseDateOnly(explicitExpiresAt);
      } else if (addDays !== undefined && addDays !== null) {
        const curExpStr = formatDateOnly(current.expiresAt);
        const base = curExpStr < todayStr ? today : parseDateOnly(curExpStr);
        newExpiry = addDaysDateOnly(base, addDays);
      } else {
        throw ApiException.unprocessable('Provide either addDays or expiresAt.');
      }

      const isActive = formatDateOnly(newExpiry) >= todayStr;
      const updated = await tx.businessSubscription.update({
        where: { id: current.id },
        data: {
          expiresAt: newExpiry,
          status: isActive ? 'ACTIVE' : 'EXPIRED',
        },
      });
      await this.syncBusinessAndOwnerStatus(tx, businessId, isActive);
      return updated;
    });
  }

  @Cron('0 5 0 * * *', { timeZone: process.env.APP_BUSINESS_TIMEZONE || 'Asia/Kolkata' })
  async runExpirySweep(): Promise<number> {
    const today = parseDateOnly(todayDateString());
    const expired = await this.prisma.businessSubscription.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lt: today },
      },
    });

    let count = 0;
    for (const sub of expired) {
      await this.prisma.$transaction(async (tx) => {
        await tx.businessSubscription.update({
          where: { id: sub.id },
          data: { status: 'EXPIRED' },
        });
        await this.syncBusinessAndOwnerStatus(tx, sub.businessId, false);
      });
      count++;
    }
    if (count > 0) {
      this.logger.log(`Subscription expiry sweep deactivated ${count} expired business(es).`);
    }
    return count;
  }

  verifyRazorpaySignature(orderId: string, paymentId: string, signature: string): void {
    const secret = loadAppConfig().razorpay.keySecret;
    if (!secret || secret.trim() === '') {
      throw ApiException.forbidden('RAZORPAY_NOT_CONFIGURED', 'Razorpay secret is not configured on server.');
    }
    const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`, 'utf8').digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signature || '', 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw ApiException.forbidden('INVALID_SIGNATURE', 'Invalid Razorpay payment signature.');
    }
  }

  verifyWebhookSignature(rawBody: string, signatureHeader?: string): void {
    const webhookSecret = loadAppConfig().razorpay.webhookSecret;
    if (!webhookSecret || webhookSecret.trim() === '') {
      throw ApiException.forbidden('WEBHOOK_NOT_CONFIGURED', 'Razorpay webhook secret is not configured.');
    }
    const expected = createHmac('sha256', webhookSecret).update(rawBody, 'utf8').digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signatureHeader || '', 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw ApiException.forbidden('INVALID_SIGNATURE', 'Invalid Razorpay webhook signature.');
    }
  }

  private async syncBusinessAndOwnerStatus(
    tx: { business: PrismaService['business']; user: PrismaService['user'] },
    businessId: string,
    active: boolean,
  ) {
    const biz = await tx.business.findUnique({ where: { id: businessId } });
    if (!biz) return;
    const targetStatus = active ? 'ACTIVE' : 'INACTIVE';
    await tx.business.update({ where: { id: businessId }, data: { status: targetStatus } });
    await tx.user.update({ where: { id: biz.ownerUserId }, data: { status: targetStatus } });
  }
}

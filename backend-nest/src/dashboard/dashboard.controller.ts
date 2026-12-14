import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import Decimal from 'decimal.js';
import { Response } from 'express';
import { buildCsv } from '../common/csv-export.util';
import { CurrentUser } from '../common/current-user.decorator';
import {
  daysBetweenDateOnly,
  formatDateOnly,
  parseDateOnly,
  todayDateString,
  toDecimal,
  toMoneyNumber,
} from '../common/date.util';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';

@ApiTags('Dashboard & Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api')
export class DashboardController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantGuard: TenantGuardService,
  ) {}

  @Get('dashboard')
  async dashboard(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'dashboard');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const [bookings, payments, expenses, sub] = await Promise.all([
        tx.booking.findMany({ where: { businessId: p.businessId!, status: 'ACTIVE' }, orderBy: { bookingDate: 'desc' } }),
        tx.payment.findMany({ where: { businessId: p.businessId! }, orderBy: { paymentDate: 'desc' } }),
        tx.vehicleExpense.findMany({
          where: { businessId: p.businessId!, status: 'ACTIVE' },
          orderBy: { expenseDate: 'desc' },
        }),
        tx.businessSubscription.findFirst({
          where: { businessId: p.businessId! },
          orderBy: { expiresAt: 'desc' },
        }),
      ]);

      const totalBilled = bookings.reduce((acc, b) => acc.plus(toDecimal(b.totalAmount)), new Decimal(0));
      const totalCollected = payments.reduce((acc, pay) => acc.plus(toDecimal(pay.amount)), new Decimal(0));
      const totalExpenses = expenses.reduce((acc, e) => acc.plus(toDecimal(e.amount)), new Decimal(0));
      const totalReceivables = Decimal.max(0, totalBilled.minus(totalCollected));
      const pendingDeliveries = bookings.filter((b) => b.deliveryStatus === 'PENDING').length;
      const totalLoads = bookings.reduce((acc, b) => acc + b.loads, 0);

      const todayStr = todayDateString();
      const today = parseDateOnly(todayStr);
      const daysRemaining =
        sub && sub.status === 'ACTIVE' && formatDateOnly(sub.expiresAt) >= todayStr
          ? daysBetweenDateOnly(today, parseDateOnly(sub.expiresAt))
          : 0;

      return {
        totalBilled: toMoneyNumber(totalBilled),
        totalCollected: toMoneyNumber(totalCollected),
        totalExpenses: toMoneyNumber(totalExpenses),
        netProfit: toMoneyNumber(totalCollected.minus(totalExpenses)),
        totalReceivables: toMoneyNumber(totalReceivables),
        totalLoads,
        pendingDeliveries,
        daysRemaining,
        subscription: sub
          ? {
              id: sub.id,
              businessId: sub.businessId,
              planCode: sub.planCode,
              amountInr: toMoneyNumber(sub.amountInr),
              status: sub.status,
              startsAt: formatDateOnly(sub.startsAt),
              expiresAt: formatDateOnly(sub.expiresAt),
              razorpayOrderId: sub.razorpayOrderId,
              razorpayPaymentId: sub.razorpayPaymentId,
            }
          : null,
      };
    });
  }

  @Get('reports/monthly')
  async monthlyReport(@CurrentUser() user: CurrentPrincipal, @Query('month') month: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'reports');
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const [bookingsAll, paymentsAll, expensesAll] = await Promise.all([
        tx.booking.findMany({ where: { businessId: p.businessId!, status: 'ACTIVE' } }),
        tx.payment.findMany({ where: { businessId: p.businessId! } }),
        tx.vehicleExpense.findMany({ where: { businessId: p.businessId!, status: 'ACTIVE' } }),
      ]);

      const bookings = bookingsAll.filter((b) => formatDateOnly(b.bookingDate).startsWith(month));
      const payments = paymentsAll.filter((pay) => formatDateOnly(pay.paymentDate).startsWith(month));
      const expenses = expensesAll.filter((e) => formatDateOnly(e.expenseDate).startsWith(month));

      const billed = bookings.reduce((acc, b) => acc.plus(toDecimal(b.totalAmount)), new Decimal(0));
      const collected = payments.reduce((acc, pay) => acc.plus(toDecimal(pay.amount)), new Decimal(0));
      const exp = expenses.reduce((acc, e) => acc.plus(toDecimal(e.amount)), new Decimal(0));
      const deliveredLoads = bookings
        .filter((b) => b.deliveryStatus === 'COMPLETED')
        .reduce((acc, b) => acc + b.loads, 0);

      return {
        month,
        deliveredLoads,
        billed: toMoneyNumber(billed),
        collected: toMoneyNumber(collected),
        expenses: toMoneyNumber(exp),
        netProfit: toMoneyNumber(collected.minus(exp)),
        outstanding: toMoneyNumber(Decimal.max(0, billed.minus(collected))),
      };
    });
  }

  @Get('exports/all')
  async exportAll(@CurrentUser() user: CurrentPrincipal, @Res() res: Response) {
    const p = await this.tenantGuard.requireBusinessOwner(user, null);
    const csv = await this.prisma.withTenant(p.businessId, async (tx) => {
      const [customers, bookings, payments, expenses] = await Promise.all([
        tx.customer.findMany({ where: { businessId: p.businessId!, status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
        tx.booking.findMany({ where: { businessId: p.businessId!, status: 'ACTIVE' }, orderBy: { bookingDate: 'desc' } }),
        tx.payment.findMany({ where: { businessId: p.businessId! }, orderBy: { paymentDate: 'desc' } }),
        tx.vehicleExpense.findMany({
          where: { businessId: p.businessId!, status: 'ACTIVE' },
          orderBy: { expenseDate: 'desc' },
        }),
      ]);

      const rows: unknown[][] = [];
      for (const c of customers) {
        rows.push(['CUSTOMER', c.id, formatDateOnly(c.createdAt), c.name, c.mobile, c.village]);
      }
      for (const b of bookings) {
        rows.push(['BOOKING', b.id, formatDateOnly(b.bookingDate), b.material, b.loads, toDecimal(b.totalAmount).toFixed(2)]);
      }
      for (const pay of payments) {
        rows.push([
          'PAYMENT',
          pay.id,
          formatDateOnly(pay.paymentDate),
          pay.mode,
          toDecimal(pay.amount).toFixed(2),
          pay.transactionId ?? '',
        ]);
      }
      for (const e of expenses) {
        rows.push([
          'EXPENSE',
          e.id,
          formatDateOnly(e.expenseDate),
          e.type,
          toDecimal(e.amount).toFixed(2),
          e.description,
        ]);
      }

      return buildCsv(['RecordType', 'ID', 'Date', 'Category/Name', 'Value/Mobile', 'Details'], rows);
    });

    const filename = `tractor-all-data-${todayDateString()}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=UTF-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(csv, 'utf8'));
  }
}

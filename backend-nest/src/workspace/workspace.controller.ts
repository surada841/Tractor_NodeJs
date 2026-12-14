import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Business } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { formatDateOnly, toMoneyNumber } from '../common/date.util';
import { PrismaService } from '../database/prisma.service';
import { formatLoadCode } from '../receipts/transaction-id-generator';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';

@ApiTags('Workspace')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api')
export class WorkspaceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly tenantGuard: TenantGuardService,
  ) {}

  @Get('workspace')
  async ownerWorkspace(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, null);
    const biz = await this.prisma.business.findUnique({ where: { id: p.businessId! } });
    if (!biz) throw ApiException.notFound('Business not found.');

    const [business, platformSettings, globalLoadTypes, globalExpenseCategories, auditLogs] = await Promise.all([
      this.buildBusinessProjection(biz),
      this.buildPlatformSettingsProjection(),
      this.buildGlobalLoadTypes(),
      this.buildGlobalExpenseCategories(),
      this.auditService.query({ businessId: p.businessId! }),
    ]);

    return {
      business,
      platformSettings,
      globalLoadTypes,
      globalExpenseCategories,
      auditLogs,
    };
  }

  @Get('super-admin/workspace')
  async superAdminWorkspace(@CurrentUser() user: CurrentPrincipal) {
    await this.tenantGuard.requireSuperAdmin(user);
    const [allBusinesses, users, platformSettings, globalLoadTypes, globalExpenseCategories, auditLogs] =
      await Promise.all([
        this.prisma.business.findMany({ orderBy: { registeredAt: 'desc' } }),
        this.prisma.user.findMany(),
        this.buildPlatformSettingsProjection(),
        this.buildGlobalLoadTypes(),
        this.buildGlobalExpenseCategories(),
        this.auditService.query({}),
      ]);

    const bizByOwner = new Map(allBusinesses.map((b) => [b.ownerUserId, b.id]));
    const businesses = await Promise.all(allBusinesses.map((b) => this.buildBusinessProjection(b)));
    const accounts = users.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
      status: u.status,
      mobile: u.mobile,
      email: u.email,
      businessId: bizByOwner.get(u.id) ?? null,
    }));

    return {
      businesses,
      accounts,
      platformSettings,
      globalLoadTypes,
      globalExpenseCategories,
      auditLogs,
    };
  }

  private async buildPlatformSettingsProjection() {
    const [ps, modules, plans] = await Promise.all([
      this.prisma.platformSettings.findUnique({ where: { id: 1 } }),
      this.prisma.ownerModuleAccess.findMany({ where: { isEnabled: true } }),
      this.prisma.subscriptionPlan.findMany({ orderBy: { durationDays: 'asc' } }),
    ]);

    return {
      platformName: ps?.platformName ?? 'Tractor Expo',
      supportEmail: ps?.supportEmail ?? '',
      supportPhone: ps?.supportPhone ?? '',
      allowSelfRegistration: ps?.allowSelfRegistration ?? true,
      defaultCurrency: 'INR',
      razorpayKeyId: ps?.razorpayKeyId ?? '',
      razorpayAccountName: ps?.razorpayAccountName ?? '',
      vaartixSenderEmail: ps?.vaartixSenderEmail ?? '',
      subscriptionPlans: plans.map((pl) => ({
        code: pl.code,
        label: pl.label,
        durationDays: pl.durationDays,
        amountInr: toMoneyNumber(pl.amountInr),
        isActive: pl.isActive,
      })),
      ownerAllowedModules: modules.map((m) => m.moduleKey),
    };
  }

  private async buildGlobalLoadTypes() {
    const rows = await this.prisma.masterLoadType.findMany({
      where: { businessId: null, status: 'ACTIVE' },
      orderBy: { name: 'asc' },
    });
    return rows.map((item) => ({
      id: item.id,
      name: item.name,
      isActive: item.isActive,
      scope: 'GLOBAL',
    }));
  }

  private async buildGlobalExpenseCategories() {
    const rows = await this.prisma.masterExpenseCategory.findMany({
      where: { businessId: null, status: 'ACTIVE' },
      orderBy: { name: 'asc' },
    });
    return rows.map((item) => ({
      id: item.id,
      name: item.name,
      isActive: item.isActive,
      scope: 'GLOBAL',
    }));
  }

  private async buildBusinessProjection(biz: Business) {
    const bizId = biz.id;
    const [
      s,
      allPlans,
      subs,
      customers,
      bookings,
      payments,
      bulks,
      expenses,
      customLoads,
      customExpCats,
      customVillages,
      receipts,
    ] = await Promise.all([
      this.prisma.businessSettings.findUnique({ where: { businessId: bizId } }),
      this.prisma.subscriptionPlan.findMany(),
      this.prisma.businessSubscription.findMany({ where: { businessId: bizId }, orderBy: { startsAt: 'desc' } }),
      this.prisma.customer.findMany({ where: { businessId: bizId, status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
      this.prisma.booking.findMany({ where: { businessId: bizId, status: 'ACTIVE' }, orderBy: { bookingDate: 'desc' } }),
      this.prisma.payment.findMany({ where: { businessId: bizId }, orderBy: { paymentDate: 'desc' } }),
      this.prisma.bulkPayment.findMany({ where: { businessId: bizId }, orderBy: { paymentDate: 'desc' } }),
      this.prisma.vehicleExpense.findMany({
        where: { businessId: bizId, status: 'ACTIVE' },
        orderBy: { expenseDate: 'desc' },
      }),
      this.prisma.masterLoadType.findMany({ where: { businessId: bizId, status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
      this.prisma.masterExpenseCategory.findMany({
        where: { businessId: bizId, status: 'ACTIVE' },
        orderBy: { name: 'asc' },
      }),
      this.prisma.masterVillage.findMany({ where: { businessId: bizId, status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
      this.prisma.transactionReceipt.findMany({ where: { businessId: bizId }, orderBy: { createdAt: 'desc' } }),
    ]);

    const planLabels = new Map(allPlans.map((pl) => [pl.code, pl.label]));
    const subHistory = subs.map((sub) => ({
      id: sub.id,
      planCode: sub.planCode,
      planLabel: planLabels.get(sub.planCode) ?? sub.planCode,
      amountInr: toMoneyNumber(sub.amountInr),
      status: sub.status,
      startsAt: formatDateOnly(sub.startsAt),
      expiresAt: formatDateOnly(sub.expiresAt),
      razorpayOrderId: sub.razorpayOrderId ?? '',
      razorpayPaymentId: sub.razorpayPaymentId ?? '',
    }));

    const currentSub =
      subHistory.reduce<(typeof subHistory)[number] | null>(
        (best, cur) => (!best || cur.expiresAt > best.expiresAt ? cur : best),
        null,
      ) ?? null;

    const paymentsByBooking = new Map<string, typeof payments>();
    const paymentsByBulk = new Map<string, typeof payments>();
    for (const pay of payments) {
      const bl = paymentsByBooking.get(pay.bookingId) ?? [];
      bl.push(pay);
      paymentsByBooking.set(pay.bookingId, bl);
      if (pay.bulkPaymentId) {
        const bpl = paymentsByBulk.get(pay.bulkPaymentId) ?? [];
        bpl.push(pay);
        paymentsByBulk.set(pay.bulkPaymentId, bpl);
      }
    }

    const bookingDtos = bookings.map((b) => {
      const pDtos = (paymentsByBooking.get(b.id) ?? [])
        .slice()
        .sort((x, y) => formatDateOnly(x.paymentDate).localeCompare(formatDateOnly(y.paymentDate)))
        .map((pay) => ({
          id: pay.id,
          amount: toMoneyNumber(pay.amount),
          date: formatDateOnly(pay.paymentDate),
          mode: pay.mode,
          notes: pay.notes ?? '',
          source: pay.bulkPaymentId ? 'bulk' : 'booking',
          transactionId: pay.transactionId,
        }));
      return {
        id: b.id,
        customerId: b.customerId,
        loadNumber: b.loadNumber,
        bookingDate: formatDateOnly(b.bookingDate),
        material: b.material,
        loads: b.loads,
        pricePerLoad: toMoneyNumber(b.pricePerLoad),
        totalAmount: toMoneyNumber(b.totalAmount),
        deliveryStatus: b.deliveryStatus,
        vehicleInfo: b.vehicleInfo ?? '',
        remarks: b.remarks ?? '',
        payments: pDtos,
      };
    });

    const bulkDtos = bulks.map((bp) => ({
      id: bp.id,
      customerId: bp.customerId,
      amount: toMoneyNumber(bp.amount),
      date: formatDateOnly(bp.paymentDate),
      mode: bp.mode,
      notes: bp.notes ?? '',
      allocations: (paymentsByBulk.get(bp.id) ?? []).map((pay) => ({
        bookingId: pay.bookingId,
        amount: toMoneyNumber(pay.amount),
      })),
    }));

    const receiptIds = receipts.map((r) => r.id);
    const allAmendments =
      receiptIds.length === 0
        ? []
        : await this.prisma.receiptAmendment.findMany({
            where: { receiptId: { in: receiptIds } },
            orderBy: { amendedAt: 'desc' },
          });
    const amendmentsByReceipt = new Map<string, typeof allAmendments>();
    for (const a of allAmendments) {
      const list = amendmentsByReceipt.get(a.receiptId) ?? [];
      list.push(a);
      amendmentsByReceipt.set(a.receiptId, list);
    }

    const receiptDtos = receipts.map((r) => ({
      id: r.id,
      businessId: r.businessId,
      ownerId: r.ownerId,
      ownerName: r.ownerName,
      businessName: r.businessName,
      businessMobile: r.businessMobile ?? '',
      businessAddress: r.businessAddress ?? '',
      bookingId: r.bookingId,
      paymentId: r.paymentId,
      customerId: r.customerId,
      customerName: r.customerName,
      customerMobile: r.customerMobile ?? '',
      customerVillage: r.customerVillage ?? '',
      transactionId: r.transactionId,
      receiptNumber: r.receiptNumber,
      loadNumber: r.loadNumber,
      loadCode: formatLoadCode(r.loadNumber),
      bookingDate: formatDateOnly(r.bookingDate),
      transactionDate: formatDateOnly(r.transactionDate),
      material: r.material,
      loads: r.loads,
      pricePerLoad: toMoneyNumber(r.pricePerLoad),
      vehicleInfo: r.vehicleInfo ?? '',
      totalAmount: toMoneyNumber(r.totalAmount),
      amountPaid: toMoneyNumber(r.amountPaid),
      balanceAmount: toMoneyNumber(r.balanceAmount),
      paymentStatus: r.paymentStatus,
      paymentMode: r.paymentMode,
      paymentConfirmed: r.paymentConfirmed,
      receiptStatus: r.receiptStatus,
      verificationToken: r.verificationToken,
      receiptVerificationUrl: r.receiptVerificationUrl,
      receiptHash: r.receiptHash,
      digitalSignature: r.digitalSignature,
      createdAt: r.createdAt.toISOString(),
      finalizedAt: r.finalizedAt.toISOString(),
      amendments: (amendmentsByReceipt.get(r.id) ?? []).map((a) => ({
        id: a.id,
        reason: a.reason,
        amendmentDetails: a.amendmentDetails ?? '',
        amendedBy: a.amendedBy,
        amendedAt: a.amendedAt.toISOString(),
      })),
    }));

    return {
      id: biz.id,
      ownerUserId: biz.ownerUserId,
      status: biz.status,
      registeredAt: formatDateOnly(biz.registeredAt),
      subscription: currentSub,
      subscriptionHistory: subHistory,
      data: {
        settings: {
          businessName: s?.businessName ?? '',
          ownerName: s?.ownerName ?? '',
          mobile: s?.mobile ?? '',
          email: s?.email ?? '',
          address: s?.address ?? '',
          currency: 'INR',
        },
        customers: customers.map((c) => ({
          id: c.id,
          name: c.name,
          mobile: c.mobile,
          village: c.village,
          createdAt: formatDateOnly(c.createdAt),
        })),
        bookings: bookingDtos,
        bulkPayments: bulkDtos,
        expenses: expenses.map((e) => ({
          id: e.id,
          date: formatDateOnly(e.expenseDate),
          type: e.type,
          amount: toMoneyNumber(e.amount),
          description: e.description,
        })),
        customLoadTypes: customLoads.map((item) => ({
          id: item.id,
          name: item.name,
          isActive: item.isActive,
          scope: 'BUSINESS',
          businessId: bizId,
        })),
        customExpenseCategories: customExpCats.map((item) => ({
          id: item.id,
          name: item.name,
          isActive: item.isActive,
          scope: 'BUSINESS',
          businessId: bizId,
        })),
        customVillages: customVillages.map((item) => ({
          id: item.id,
          name: item.name,
          isActive: item.isActive,
          scope: 'BUSINESS',
          businessId: bizId,
        })),
        transactionReceipts: receiptDtos,
      },
    };
  }
}

import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { getCurrentTraceId } from '../common/request-trace.middleware';
import { PrismaService } from '../database/prisma.service';

export interface AuditChangeDto {
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
}

export interface AuditLogDto {
  id: string;
  occurredAt: string;
  traceId: string;
  actorUserId: string | null;
  actorName: string;
  actorRole: string;
  targetBusinessId: string | null;
  targetBusinessName: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  summary: string;
  changes: AuditChangeDto[];
  ipAddress: string | null;
  customerName: string | null;
  customerMobile: string | null;
  customerVillage: string | null;
  outcome: string;
  errorCode: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    actorUserId: string | null,
    actorRole: string | null,
    targetBusinessId: string | null,
    action: string,
    entityType: string | null,
    entityId: string | null,
    changeNote: string | null,
    ipAddress: string | null,
    outcome: string | null,
    errorCode: string | null,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    await this.insertAudit(
      tx ?? this.prisma,
      actorUserId,
      actorRole,
      targetBusinessId,
      action,
      entityType,
      entityId,
      changeNote,
      ipAddress,
      outcome,
      errorCode,
    );
  }

  async recordIndependent(
    actorUserId: string | null,
    actorRole: string | null,
    targetBusinessId: string | null,
    action: string,
    entityType: string | null,
    entityId: string | null,
    changeNote: string | null,
    ipAddress: string | null,
    outcome: string | null,
    errorCode: string | null,
  ): Promise<void> {
    await this.insertAudit(
      this.prisma,
      actorUserId,
      actorRole,
      targetBusinessId,
      action,
      entityType,
      entityId,
      changeNote,
      ipAddress,
      outcome,
      errorCode,
    );
  }

  async recordFieldChange(
    actorUserId: string | null,
    actorRole: string | null,
    targetBusinessId: string | null,
    action: string,
    entityType: string | null,
    entityId: string | null,
    fieldName: string,
    oldValue: string | null,
    newValue: string | null,
    ipAddress: string | null,
  ): Promise<void> {
    const traceId = getCurrentTraceId();
    const safeIp = ipAddress && ipAddress.trim() !== '' && ipAddress.length <= 45 ? ipAddress : null;
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      INSERT INTO audit_logs (
        trace_id, actor_user_id, actor_role, target_business_id,
        action, entity_type, entity_id, ip_address, outcome, error_code
      ) VALUES (
        ${traceId}::uuid, ${actorUserId}::uuid, ${actorRole ?? 'ANONYMOUS'}, ${targetBusinessId}::uuid,
        ${action}, ${entityType}, ${entityId}::uuid, CAST(${safeIp} AS inet), 'SUCCESS', NULL
      )
      RETURNING id
    `;
    const auditId = rows[0]?.id;
    if (auditId) {
      await this.prisma.auditLogChange.create({
        data: {
          auditLogId: auditId,
          fieldName,
          oldValue,
          newValue,
        },
      });
    }
  }

  private async insertAudit(
    db: PrismaService | Prisma.TransactionClient,
    actorUserId: string | null,
    actorRole: string | null,
    targetBusinessId: string | null,
    action: string,
    entityType: string | null,
    entityId: string | null,
    changeNote: string | null,
    ipAddress: string | null,
    outcome: string | null,
    errorCode: string | null,
  ): Promise<void> {
    const traceId = getCurrentTraceId();
    const safeIp = ipAddress && ipAddress.trim() !== '' && ipAddress.length <= 45 ? ipAddress : null;
    const rows = await db.$queryRaw<Array<{ id: string }>>`
      INSERT INTO audit_logs (
        trace_id, actor_user_id, actor_role, target_business_id,
        action, entity_type, entity_id, ip_address, outcome, error_code
      ) VALUES (
        ${traceId}::uuid, ${actorUserId}::uuid, ${actorRole ?? 'ANONYMOUS'}, ${targetBusinessId}::uuid,
        ${action}, ${entityType}, ${entityId}::uuid, CAST(${safeIp} AS inet), ${outcome ?? 'SUCCESS'}, ${errorCode}
      )
      RETURNING id
    `;
    const auditId = rows[0]?.id;
    if (auditId && changeNote && changeNote.trim() !== '') {
      await db.$executeRaw`
        INSERT INTO audit_log_changes (audit_log_id, field_name, old_value, new_value)
        VALUES (${auditId}::uuid, 'detail', NULL, ${changeNote})
      `;
    }
  }

  async query(params: {
    businessId?: string;
    actorUserId?: string;
    action?: string;
    entityType?: string;
    search?: string;
    traceId?: string;
    from?: string;
    to?: string;
  }): Promise<AuditLogDto[]> {
    const conditions: Prisma.Sql[] = [Prisma.sql`1=1`];
    if (params.businessId) conditions.push(Prisma.sql`a.target_business_id = ${params.businessId}::uuid`);
    if (params.actorUserId) conditions.push(Prisma.sql`a.actor_user_id = ${params.actorUserId}::uuid`);
    if (params.action?.trim()) conditions.push(Prisma.sql`a.action = ${params.action.trim()}`);
    if (params.entityType?.trim()) conditions.push(Prisma.sql`a.entity_type = ${params.entityType.trim()}`);
    if (params.traceId?.trim()) conditions.push(Prisma.sql`a.trace_id::text = ${params.traceId.trim()}`);
    if (params.from) conditions.push(Prisma.sql`a.occurred_at::date >= ${params.from}::date`);
    if (params.to) conditions.push(Prisma.sql`a.occurred_at::date <= ${params.to}::date`);
    if (params.search?.trim()) {
      const q = `%${params.search.trim().toLowerCase()}%`;
      conditions.push(
        Prisma.sql`(LOWER(COALESCE(u.name, '')) LIKE ${q} OR LOWER(COALESCE(bs.business_name, '')) LIKE ${q} OR LOWER(a.action) LIKE ${q})`,
      );
    }

    const whereClause = Prisma.join(conditions, ' AND ');
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: string;
        occurred_at: Date;
        trace_id: string;
        actor_user_id: string | null;
        actor_name: string;
        actor_role: string;
        target_business_id: string | null;
        target_business_name: string;
        action: string;
        entity_type: string | null;
        entity_id: string | null;
        ip_address: string | null;
        customer_name: string | null;
        customer_mobile: string | null;
        customer_village: string | null;
        outcome: string;
        error_code: string | null;
      }>
    >`
      SELECT a.id, a.occurred_at, a.trace_id, a.actor_user_id,
             COALESCE(u.name, 'System') AS actor_name,
             a.actor_role, a.target_business_id,
             COALESCE(bs.business_name, '') AS target_business_name,
             a.action, a.entity_type, a.entity_id,
             host(a.ip_address) AS ip_address,
             COALESCE(c_direct.name, c_book.name, c_pay.name, c_bulk.name) AS customer_name,
             COALESCE(c_direct.mobile, c_book.mobile, c_pay.mobile, c_bulk.mobile) AS customer_mobile,
             COALESCE(c_direct.village, c_book.village, c_pay.village, c_bulk.village) AS customer_village,
             a.outcome, a.error_code
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_user_id
      LEFT JOIN business_settings bs ON bs.business_id = a.target_business_id
      LEFT JOIN customers c_direct ON a.entity_type = 'CUSTOMER' AND c_direct.id = a.entity_id
      LEFT JOIN bookings b_direct ON a.entity_type = 'BOOKING' AND b_direct.id = a.entity_id
      LEFT JOIN customers c_book ON c_book.id = b_direct.customer_id
      LEFT JOIN payments p_direct ON a.entity_type = 'PAYMENT' AND p_direct.id = a.entity_id
      LEFT JOIN bookings b_pay ON b_pay.id = p_direct.booking_id
      LEFT JOIN customers c_pay ON c_pay.id = b_pay.customer_id
      LEFT JOIN bulk_payments bp_direct ON a.entity_type = 'BULK_PAYMENT' AND bp_direct.id = a.entity_id
      LEFT JOIN customers c_bulk ON c_bulk.id = bp_direct.customer_id
      WHERE ${whereClause}
      ORDER BY a.occurred_at DESC
      LIMIT 500
    `;

    if (rows.length === 0) return [];

    const auditIds = rows.map((r) => r.id);
    const changes = await this.prisma.auditLogChange.findMany({
      where: { auditLogId: { in: auditIds } },
    });

    const changesByAuditId = new Map<string, AuditChangeDto[]>();
    for (const c of changes) {
      const list = changesByAuditId.get(c.auditLogId) ?? [];
      list.push({
        fieldName: c.fieldName,
        oldValue: c.oldValue,
        newValue: c.newValue,
      });
      changesByAuditId.set(c.auditLogId, list);
    }

    return rows.map((r) => {
      const rowChanges = changesByAuditId.get(r.id) ?? [];
      const detailNote = rowChanges.find((c) => c.fieldName.toLowerCase() === 'detail' && c.newValue?.trim())?.newValue;
      const summary = detailNote ?? `${r.action}${r.entity_type ? ` on ${r.entity_type}` : ''}`;
      return {
        id: r.id,
        occurredAt: r.occurred_at.toISOString(),
        traceId: r.trace_id,
        actorUserId: r.actor_user_id,
        actorName: r.actor_name,
        actorRole: r.actor_role,
        targetBusinessId: r.target_business_id,
        targetBusinessName: r.target_business_name,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        summary,
        changes: rowChanges,
        ipAddress: r.ip_address,
        customerName: r.customer_name,
        customerMobile: r.customer_mobile,
        customerVillage: r.customer_village,
        outcome: r.outcome,
        errorCode: r.error_code,
      };
    });
  }
}

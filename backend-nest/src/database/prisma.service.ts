import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Executes a callback inside a PostgreSQL transaction with `app.current_business_id`
   * set for Row-Level Security (RLS) defense-in-depth, mirroring TenantGuardService.java.
   */
  async withTenant<T>(
    businessId: string | null | undefined,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(async (tx) => {
      if (businessId) {
        await tx.$executeRaw`SELECT set_config('app.current_business_id', ${businessId}, true)`;
      } else {
        await tx.$executeRaw`SELECT set_config('app.current_business_id', '', true)`;
      }
      return fn(tx);
    });
  }
}

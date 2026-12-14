import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { BookingsModule } from './bookings/bookings.module';
import { SuperAdminBootstrapService } from './bootstrap/super-admin-bootstrap.service';
import { RequestTraceMiddleware } from './common/request-trace.middleware';
import { loadAppConfig } from './config/app.config';
import { CustomersModule } from './customers/customers.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { PrismaModule } from './database/prisma.module';
import { ExpensesModule } from './expenses/expenses.module';
import { HealthController } from './health/health.controller';
import { MasterDataModule } from './master-data/master-data.module';
import { PaymentsModule } from './payments/payments.module';
import { ReceiptsModule } from './receipts/receipts.module';
import { SecurityModule } from './security/security.module';
import { SettingsModule } from './settings/settings.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { SuperAdminModule } from './super-admin/super-admin.module';
import { WorkspaceModule } from './workspace/workspace.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadAppConfig],
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    SecurityModule,
    AuditModule,
    AuthModule,
    SettingsModule,
    MasterDataModule,
    CustomersModule,
    ExpensesModule,
    ReceiptsModule,
    BookingsModule,
    PaymentsModule,
    SubscriptionsModule,
    DashboardModule,
    WorkspaceModule,
    SuperAdminModule,
  ],
  controllers: [HealthController],
  providers: [SuperAdminBootstrapService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestTraceMiddleware).forRoutes('*');
  }
}

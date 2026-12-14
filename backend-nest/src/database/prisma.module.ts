import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { SchemaInitService } from './schema-init.service';

@Global()
@Module({
  providers: [PrismaService, SchemaInitService],
  exports: [PrismaService],
})
export class PrismaModule {}

import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../database/prisma.service';

@ApiTags('Health')
@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('actuator/health')
  async actuatorHealth() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'UP' };
  }

  @Get('api/health')
  async apiHealth() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'UP' };
  }

  @Get('actuator/info')
  info() {
    return {
      app: 'tractor-expo-backend',
      runtime: `node-${process.version}`,
    };
  }
}

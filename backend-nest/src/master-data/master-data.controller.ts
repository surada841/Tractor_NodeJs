import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { ApiException } from '../common/api.exception';
import { CurrentUser } from '../common/current-user.decorator';
import { IsNotBlank } from '../common/validators';
import { PrismaService } from '../database/prisma.service';
import { CurrentPrincipal } from '../security/current-principal.interface';
import { JwtAuthGuard } from '../security/jwt-auth.guard';
import { TenantGuardService } from '../security/tenant-guard.service';

class MasterItemRequest {
  @IsNotBlank()
  name!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@ApiTags('Master Data')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/master-data')
export class MasterDataController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantGuard: TenantGuardService,
  ) {}

  @Get('load-types')
  async listLoadTypes(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    return this.prisma.masterLoadType.findMany({
      where: {
        status: 'ACTIVE',
        OR: [{ businessId: null }, { businessId: p.businessId! }],
      },
      orderBy: { name: 'asc' },
    });
  }

  @Post('load-types')
  @HttpCode(HttpStatus.CREATED)
  async createLoadType(@CurrentUser() user: CurrentPrincipal, @Body() req: MasterItemRequest) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    return this.prisma.masterLoadType.create({
      data: {
        businessId: p.businessId!,
        name: req.name.trim().toUpperCase(),
        isActive: req.isActive ?? true,
        status: 'ACTIVE',
      },
    });
  }

  @Put('load-types/:id')
  async updateLoadType(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() req: MasterItemRequest,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    const existing = await this.prisma.masterLoadType.findFirst({
      where: { id, businessId: p.businessId!, status: 'ACTIVE' },
    });
    if (!existing) {
      throw ApiException.notFound('Custom load type not found.');
    }
    return this.prisma.masterLoadType.update({
      where: { id },
      data: {
        name: req.name.trim().toUpperCase(),
        ...(req.isActive !== undefined ? { isActive: req.isActive } : {}),
      },
    });
  }

  @Delete('load-types/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteLoadType(@CurrentUser() user: CurrentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    const existing = await this.prisma.masterLoadType.findFirst({
      where: { id, businessId: p.businessId!, status: 'ACTIVE' },
    });
    if (!existing) {
      throw ApiException.notFound('Custom load type not found.');
    }
    await this.prisma.masterLoadType.update({
      where: { id },
      data: { status: 'INACTIVE', isActive: false, deletedAt: new Date() },
    });
  }

  @Get('expense-categories')
  async listExpenseCategories(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    return this.prisma.masterExpenseCategory.findMany({
      where: {
        status: 'ACTIVE',
        OR: [{ businessId: null }, { businessId: p.businessId! }],
      },
      orderBy: { name: 'asc' },
    });
  }

  @Post('expense-categories')
  @HttpCode(HttpStatus.CREATED)
  async createExpenseCategory(@CurrentUser() user: CurrentPrincipal, @Body() req: MasterItemRequest) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    return this.prisma.masterExpenseCategory.create({
      data: {
        businessId: p.businessId!,
        name: req.name.trim().toUpperCase(),
        isActive: req.isActive ?? true,
        status: 'ACTIVE',
      },
    });
  }

  @Put('expense-categories/:id')
  async updateExpenseCategory(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() req: MasterItemRequest,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    const existing = await this.prisma.masterExpenseCategory.findFirst({
      where: { id, businessId: p.businessId!, status: 'ACTIVE' },
    });
    if (!existing) {
      throw ApiException.notFound('Custom expense category not found.');
    }
    return this.prisma.masterExpenseCategory.update({
      where: { id },
      data: {
        name: req.name.trim().toUpperCase(),
        ...(req.isActive !== undefined ? { isActive: req.isActive } : {}),
      },
    });
  }

  @Delete('expense-categories/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteExpenseCategory(@CurrentUser() user: CurrentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    const existing = await this.prisma.masterExpenseCategory.findFirst({
      where: { id, businessId: p.businessId!, status: 'ACTIVE' },
    });
    if (!existing) {
      throw ApiException.notFound('Custom expense category not found.');
    }
    await this.prisma.masterExpenseCategory.update({
      where: { id },
      data: { status: 'INACTIVE', isActive: false, deletedAt: new Date() },
    });
  }

  @Get('villages')
  async listVillages(@CurrentUser() user: CurrentPrincipal) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    return this.prisma.withTenant(p.businessId, (tx) =>
      tx.masterVillage.findMany({
        where: {
          status: 'ACTIVE',
          OR: [{ businessId: null }, { businessId: p.businessId! }],
        },
        orderBy: { name: 'asc' },
      }),
    );
  }

  @Post('villages')
  @HttpCode(HttpStatus.CREATED)
  async createVillage(@CurrentUser() user: CurrentPrincipal, @Body() req: MasterItemRequest) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    const cleaned = req.name.trim();
    if (!cleaned) {
      throw ApiException.unprocessable('Village name is required.');
    }
    return this.prisma.withTenant(p.businessId, (tx) =>
      tx.masterVillage.create({
        data: {
          businessId: p.businessId!,
          name: cleaned,
          isActive: req.isActive ?? true,
          status: 'ACTIVE',
        },
      }),
    );
  }

  @Put('villages/:id')
  async updateVillage(
    @CurrentUser() user: CurrentPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() req: MasterItemRequest,
  ) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    const cleaned = req.name.trim();
    if (!cleaned) {
      throw ApiException.unprocessable('Village name is required.');
    }
    return this.prisma.withTenant(p.businessId, async (tx) => {
      const existing = await tx.masterVillage.findFirst({
        where: { id, businessId: p.businessId!, status: 'ACTIVE' },
      });
      if (!existing) {
        throw ApiException.notFound('Custom village not found.');
      }
      return tx.masterVillage.update({
        where: { id },
        data: {
          name: cleaned,
          ...(req.isActive !== undefined ? { isActive: req.isActive } : {}),
        },
      });
    });
  }

  @Delete('villages/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteVillage(@CurrentUser() user: CurrentPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const p = await this.tenantGuard.requireBusinessOwner(user, 'master-data');
    await this.prisma.withTenant(p.businessId, async (tx) => {
      const existing = await tx.masterVillage.findFirst({
        where: { id, businessId: p.businessId!, status: 'ACTIVE' },
      });
      if (!existing) {
        throw ApiException.notFound('Custom village not found.');
      }
      await tx.masterVillage.update({
        where: { id },
        data: { status: 'INACTIVE', isActive: false, deletedAt: new Date() },
      });
    });
  }
}

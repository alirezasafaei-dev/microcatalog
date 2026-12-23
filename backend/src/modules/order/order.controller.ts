import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { PaginationDto } from '../../shared/dto/pagination.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { MerchantMemberGuard } from '../auth/guards/merchant-member.guard';
import { DecideOrderDto, RequestOrderDto, TrackOrderDto } from './order.dto';
import { OrderService } from './order.service';

@ApiTags('Public order requests')
@Controller('public')
export class PublicOrderController {
  constructor(private readonly orders: OrderService) {}

  @Post('stores/:merchantSlug/orders')
  @Throttle({ default: { limit: 12, ttl: 60000 } })
  @Header('Cache-Control', 'no-store')
  create(@Param('merchantSlug') slug: string, @Body() body: RequestOrderDto) {
    return this.orders.create(slug, body);
  }

  // The tracking capability belongs in the body, outside access logs.
  @Post('orders/track')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Header('Cache-Control', 'no-store')
  track(@Body() body: TrackOrderDto) {
    return this.orders.track(body.trackingCode);
  }
}

@ApiTags('Merchant order requests')
@ApiBearerAuth()
@UseGuards(AuthGuard, MerchantMemberGuard)
@Controller('admin/orders')
export class AdminOrderController {
  constructor(private readonly orders: OrderService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@Req() req: { merchantId: string }, @Query() query: PaginationDto) {
    return this.orders.list(req.merchantId, query);
  }

  @Get('pending-count')
  @Header('Cache-Control', 'private, no-store')
  pendingCount(@Req() req: { merchantId: string }) {
    return this.orders.pendingCount(req.merchantId);
  }
  @Get('export.pdf')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async downloadPdf(@Req() req: { merchantId: string }, @Res() res: Response) {
    const data = await this.orders.exportReport(req.merchantId, 'pdf');
    res
      .set('Cache-Control', 'private, no-store')
      .attachment('dokanlink-orders.pdf')
      .type('application/pdf')
      .send(data);
  }

  @Get('export.xlsx')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async downloadExcel(@Req() req: { merchantId: string }, @Res() res: Response) {
    const data = await this.orders.exportReport(req.merchantId, 'xlsx');
    res
      .set('Cache-Control', 'private, no-store')
      .attachment('dokanlink-orders.xlsx')
      .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .send(data);
  }

  @Get('export.csv')
  async download(@Req() req: { merchantId: string }, @Res() res: Response) {
    const csv = await this.orders.exportCsv(req.merchantId);
    res
      .set('Cache-Control', 'private, no-store')
      .attachment('orders.csv')
      .type('text/csv')
      .send(csv);
  }

  @Patch(':id')
  @Header('Cache-Control', 'private, no-store')
  decide(
    @Req() req: { merchantId: string },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecideOrderDto,
  ) {
    return this.orders.decide(req.merchantId, id, body);
  }
}

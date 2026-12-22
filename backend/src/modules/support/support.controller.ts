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
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '../auth/guards/auth.guard';
import { MerchantMemberGuard } from '../auth/guards/merchant-member.guard';
import { RequireMemberRoles } from '../auth/decorators/roles.decorator';
import { AnswerSupportDto, ReadSupportDto, WriteSupportDto } from './support.dto';
import { SupportService } from './support.service';

type Member = { userId: string; membership: { role: string } };

@Controller('public/support')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Header('Cache-Control', 'no-store')
  send(@Body() body: WriteSupportDto) {
    return this.support.send(body);
  }

  @Post('track')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Header('Cache-Control', 'no-store')
  track(@Body() body: ReadSupportDto) {
    return this.support.track(body.receipt);
  }
}

@Controller('admin/support')
@UseGuards(AuthGuard, MerchantMemberGuard)
export class SupportInboxController {
  constructor(private readonly support: SupportService) {}

  @Get('access')
  @RequireMemberRoles('owner', 'editor', 'viewer')
  @Header('Cache-Control', 'private, no-store')
  access(@Req() req: Member) {
    return { enabled: this.support.canAnswer(req.userId, req.membership.role) };
  }

  @Get()
  @RequireMemberRoles('owner')
  @Header('Cache-Control', 'private, no-store')
  list(@Req() req: Member) {
    return this.support.inbox(req.userId, req.membership.role);
  }

  @Patch(':id')
  @RequireMemberRoles('owner')
  @Header('Cache-Control', 'private, no-store')
  answer(
    @Req() req: Member,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AnswerSupportDto,
  ) {
    return this.support.answer(req.userId, req.membership.role, id, body.reply);
  }
}

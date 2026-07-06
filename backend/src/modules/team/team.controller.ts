import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TeamService } from './team.service';
import { BaseResponseDto } from '../../shared/dto/base-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { MerchantMemberGuard } from '../auth/guards/merchant-member.guard';
import { RequireMemberRoles } from '../auth/decorators/roles.decorator';
import { CreateInviteDto } from './dto/create-invite.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { CreateDomainDto } from './dto/create-domain.dto';

@ApiTags('Admin Team')
@Controller('admin/team')
@UseGuards(AuthGuard, MerchantMemberGuard)
@ApiBearerAuth()
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get('usage')
  @ApiOperation({ summary: 'Team member limits and usage' })
  async getUsage(@Req() req: Request): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    return new BaseResponseDto(await this.teamService.getTeamUsage(merchantId));
  }

  @Get('members')
  @ApiOperation({ summary: 'List team members' })
  async listMembers(@Req() req: Request): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    return new BaseResponseDto(await this.teamService.listMembers(merchantId));
  }

  @Get('invites')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'List pending invites' })
  async listInvites(@Req() req: Request): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    return new BaseResponseDto(await this.teamService.listInvites(merchantId));
  }

  @Post('invites')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'Invite team member by phone' })
  async createInvite(
    @Req() req: Request,
    @Body() dto: CreateInviteDto,
  ): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    const userId = (req as unknown as { userId: string }).userId;
    return new BaseResponseDto(
      await this.teamService.createInvite(merchantId, userId, dto.phone, dto.role),
    );
  }

  @Delete('invites/:id')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'Revoke pending invite' })
  async revokeInvite(
    @Req() req: Request,
    @Param('id') id: string,
  ): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    return new BaseResponseDto(await this.teamService.revokeInvite(merchantId, id));
  }

  @Patch('members/:id/role')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'Update member role' })
  async updateRole(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateMemberRoleDto,
  ): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    const actorRole = (req as unknown as { membership: { role: string } }).membership.role;
    return new BaseResponseDto(
      await this.teamService.updateMemberRole(merchantId, id, dto.role, actorRole),
    );
  }

  @Delete('members/:id')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'Remove team member' })
  async removeMember(
    @Req() req: Request,
    @Param('id') id: string,
  ): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    const actorRole = (req as unknown as { membership: { role: string } }).membership.role;
    return new BaseResponseDto(await this.teamService.removeMember(merchantId, id, actorRole));
  }

  @Get('domains')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'List custom domains' })
  async listDomains(@Req() req: Request): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    return new BaseResponseDto(await this.teamService.listDomains(merchantId));
  }

  @Post('domains')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'Register custom domain (Pro+)' })
  async createDomain(
    @Req() req: Request,
    @Body() dto: CreateDomainDto,
  ): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    return new BaseResponseDto(await this.teamService.createDomain(merchantId, dto.hostname));
  }

  @Post('domains/:id/verify')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'Mark domain as verified (manual DNS check)' })
  async verifyDomain(
    @Req() req: Request,
    @Param('id') id: string,
  ): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    return new BaseResponseDto(await this.teamService.verifyDomain(merchantId, id));
  }

  @Delete('domains/:id')
  @RequireMemberRoles('owner')
  @ApiOperation({ summary: 'Remove custom domain' })
  async removeDomain(
    @Req() req: Request,
    @Param('id') id: string,
  ): Promise<BaseResponseDto<unknown>> {
    const merchantId = (req as unknown as { merchantId: string }).merchantId;
    return new BaseResponseDto(await this.teamService.removeDomain(merchantId, id));
  }
}

@ApiTags('Public Host')
@Controller('public')
export class PublicHostController {
  constructor(private readonly teamService: TeamService) {}

  @Get('resolve-host')
  @ApiOperation({ summary: 'Resolve hostname to merchant slug (subdomain or custom domain)' })
  async resolveHost(@Query('host') host?: string): Promise<BaseResponseDto<unknown>> {
    if (!host?.trim()) {
      return new BaseResponseDto(null);
    }
    const result = await this.teamService.resolveHost(host.trim());
    return new BaseResponseDto(result);
  }
}
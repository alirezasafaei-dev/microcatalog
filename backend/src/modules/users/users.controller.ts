// path: backend/src/modules/users/users.controller.ts
import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { BaseResponseDto } from '../../shared/dto/base-response.dto';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({
    status: 200,
    description: 'User profile retrieved',
    type: BaseResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid or expired session',
  })
  async getProfile(@Req() req: Request): Promise<BaseResponseDto<unknown>> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const merchant = (req as unknown as { merchant: unknown }).merchant;
    return new BaseResponseDto(merchant);
  }
}

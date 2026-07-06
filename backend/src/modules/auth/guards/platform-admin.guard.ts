import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../../../shared/enums/error-codes.enum';
import { PLATFORM_ROLES_KEY, PlatformRole } from '../decorators/roles.decorator';

const DEFAULT_PLATFORM_ROLES: PlatformRole[] = ['super_admin', 'support'];

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = (request as { user?: { platformRole?: string } }).user;

    if (!user?.platformRole || user.platformRole === 'none') {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_PLATFORM_ADMIN_REQUIRED,
        message: 'Platform admin access required',
      });
    }

    const requiredRoles =
      this.reflector.getAllAndOverride<PlatformRole[]>(PLATFORM_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? DEFAULT_PLATFORM_ROLES;

    if (!requiredRoles.includes(user.platformRole as PlatformRole)) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_INSUFFICIENT_ROLE,
        message: 'Insufficient platform permissions',
      });
    }

    return true;
  }
}
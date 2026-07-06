import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../../../shared/enums/error-codes.enum';
import { MEMBER_ROLES_KEY, MemberRole } from '../decorators/roles.decorator';

const DEFAULT_ADMIN_ROLES: MemberRole[] = ['owner', 'editor'];

@Injectable()
export class MerchantMemberGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const membership = (request as { membership?: { role?: MemberRole } }).membership;

    if (!membership?.role) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_MEMBERSHIP_REQUIRED,
        message: 'Merchant membership required',
      });
    }

    const requiredRoles =
      this.reflector.getAllAndOverride<MemberRole[]>(MEMBER_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? DEFAULT_ADMIN_ROLES;

    if (!requiredRoles.includes(membership.role)) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_INSUFFICIENT_ROLE,
        message: 'Insufficient permissions for this action',
      });
    }

    return true;
  }
}
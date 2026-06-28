// path: backend/src/modules/auth/guards/admin.guard.ts
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../../../shared/enums/error-codes.enum';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    const merchant = (request as unknown as { merchant: unknown }).merchant;

    if (!merchant) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_ADMIN_REQUIRED,
        message: 'Admin access required',
      });
    }

    void merchant;

    // For MVP, we'll consider all authenticated merchants as admins
    // In production, you would check against actual roles/permissions
    // const isAdmin = merchant.roles?.includes('admin');
    // if (!isAdmin) {
    //   throw new ForbiddenException({
    //     code: ErrorCode.AUTH_ADMIN_REQUIRED,
    //     message: 'Admin access required',
    //   });
    // }

    return true;
  }
}

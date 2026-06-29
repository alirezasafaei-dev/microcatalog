// path: backend/src/modules/auth/guards/admin.guard.ts
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../../../shared/enums/error-codes.enum';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const merchant = (request as any).merchant as { role?: string } | undefined;

    if (!merchant) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_ADMIN_REQUIRED,
        message: 'Admin access required',
      });
    }

    if (merchant.role !== 'admin') {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_ADMIN_REQUIRED,
        message: 'Admin access required',
      });
    }

    return true;
  }
}

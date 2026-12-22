import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import type { Request } from 'express';
import { browserCredential, browserSessions } from '../browser-session';
import { Reflector } from '@nestjs/core';
import { AuthService } from '../auth.service';
import { ErrorCode } from '../../../shared/enums/error-codes.enum';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = browserSessions()
      ? browserCredential(request)
      : this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException({
        code: ErrorCode.AUTH_TOKEN_MISSING,
        message: 'Authentication token is required',
      });
    }

    const sessionContext = await this.authService.validateSession(token);

    if (!sessionContext.valid) {
      throw new UnauthorizedException({
        code: ErrorCode.AUTH_TOKEN_INVALID,
        message: 'Invalid or expired authentication token',
      });
    }

    if (sessionContext.revoked) {
      throw new UnauthorizedException({
        code: ErrorCode.AUTH_SESSION_REVOKED,
        message: 'Session has been revoked',
      });
    }

    const { user, merchant, membership } = sessionContext;

    if (!user.isActive) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_USER_INACTIVE,
        message: 'User account is inactive',
      });
    }

    if (merchant.status === 'suspended' || !merchant.isActive) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_MERCHANT_SUSPENDED,
        message: 'Merchant account is suspended',
      });
    }

    if (!membership) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_MEMBERSHIP_REQUIRED,
        message: 'Merchant membership required',
      });
    }

    const req = request as unknown as {
      user: {
        id: string;
        phone: string;
        displayName?: string;
        platformRole: string;
      };
      merchant: {
        id: string;
        phone: string;
        displayName: string;
        slug: string;
        bio?: string;
        status: string;
        createdAt: string;
      };
      membership: { id: string; role: string };
      token: string;
      merchantId: string;
      userId: string;
    };

    req.user = {
      id: user.id,
      phone: user.phone,
      displayName: user.displayName ?? undefined,
      platformRole: user.platformRole,
    };
    req.merchant = {
      id: merchant.id,
      phone: merchant.phone,
      displayName: merchant.displayName,
      slug: merchant.slug,
      bio: merchant.bio || undefined,
      status: merchant.status,
      createdAt: merchant.createdAt.toISOString(),
    };
    req.membership = {
      id: membership.id,
      role: membership.role,
    };
    req.token = token;
    req.merchantId = merchant.id;
    req.userId = user.id;

    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const headers = request.headers as unknown as Record<string, string | undefined>;
    const [type, token] = headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}

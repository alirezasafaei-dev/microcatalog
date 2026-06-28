// path: backend/src/modules/auth/guards/auth.guard.ts
import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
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
    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException({
        code: ErrorCode.AUTH_TOKEN_MISSING,
        message: 'Authentication token is required',
      });
    }

    const validation = await this.authService.validateSession(token);

    if (!validation.valid) {
      throw new UnauthorizedException({
        code: ErrorCode.AUTH_TOKEN_INVALID,
        message: 'Invalid or expired authentication token',
      });
    }

    // Attach merchant data and token to request for use in controllers
    const db = this.authService['databaseService'].getDb();
    const { merchants } = await import('../../../shared/database/schema');
    const { eq } = await import('drizzle-orm');

    const merchantList = await db
      .select()
      .from(merchants)
      .where(eq(merchants.id, validation.merchantId))
      .limit(1);

    if (merchantList.length === 0) {
      throw new UnauthorizedException({
        code: ErrorCode.AUTH_MERCHANT_NOT_FOUND,
        message: 'Merchant not found',
      });
    }

    const merchant = merchantList[0];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (request as any).merchant = {
      id: merchant.id,
      phone: merchant.phone,
      displayName: merchant.displayName,
      slug: merchant.slug,
      bio: merchant.bio || undefined,
      status: merchant.status,
      createdAt: merchant.createdAt.toISOString(),
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (request as any).token = token;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (request as any).merchantId = validation.merchantId;

    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const headers = request.headers as unknown as Record<string, string | undefined>;
    const [type, token] = headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}

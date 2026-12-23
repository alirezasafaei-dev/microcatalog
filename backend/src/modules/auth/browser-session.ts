import { ForbiddenException } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { SessionResponseDto } from './dto/session-response.dto';

export const sessionCookie = '__Host-dl_session';
const attributes = {
  path: '/',
  secure: true,
  httpOnly: true,
  sameSite: 'strict' as const,
};

export function browserSessions(): boolean {
  return process.env.DOKANLINK_COOKIE_SESSION === 'true';
}

export function requireBrowserOrigin(req: Request): void {
  if (!browserSessions() || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
  const expected = process.env.FRONTEND_URL;
  if (!expected?.startsWith('https://') || req.headers.origin !== expected)
    throw new ForbiddenException();
}

export function browserCredential(request: Request): string | undefined {
  requireBrowserOrigin(request);
  const values = request.headers.cookie
    ?.split(';')
    .map((pair) => pair.trim())
    .filter((pair) => pair.startsWith(sessionCookie + '='));
  if (!values || values.length !== 1) return undefined;
  const token = values[0].slice(sessionCookie.length + 1);
  return /^[a-f0-9]{128}$/.test(token) ? token : undefined;
}

export type ClientSession = Omit<SessionResponseDto, 'token'> & { token?: string };

export function clientSession(session: SessionResponseDto, response?: Response): ClientSession {
  if (!browserSessions()) return session;
  const { token, ...publicSession } = session;
  response?.cookie(sessionCookie, token, { ...attributes, expires: new Date(session.expiresAt) });
  return publicSession;
}

export function clearBrowserSession(response: Response): void {
  if (browserSessions()) response.clearCookie(sessionCookie, attributes);
}

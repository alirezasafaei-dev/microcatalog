import { SetMetadata } from '@nestjs/common';

export const MEMBER_ROLES_KEY = 'member_roles';
export const PLATFORM_ROLES_KEY = 'platform_roles';

export type MemberRole = 'owner' | 'editor' | 'viewer';
export type PlatformRole = 'super_admin' | 'support';

export const RequireMemberRoles = (...roles: MemberRole[]) =>
  SetMetadata(MEMBER_ROLES_KEY, roles);

export const RequirePlatformRoles = (...roles: PlatformRole[]) =>
  SetMetadata(PLATFORM_ROLES_KEY, roles);
// path: backend/src/modules/users/users.service.ts
import { Injectable } from '@nestjs/common';

@Injectable()
export class UsersService {
  constructor() {}

  // Additional user-related business logic can be added here
  // For now, the profile data is handled by the auth guard
}

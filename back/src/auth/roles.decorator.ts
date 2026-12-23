import { SetMetadata } from '@nestjs/common';
import type { UserDTO } from '../dto.js';

export type Role = UserDTO['role'];
export const ROLES_KEY = 'roles';

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

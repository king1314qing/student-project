import { User, UserRole } from '@prisma/client';

export interface PublicUser {
  id: string;
  email: string;
  username: string | null;
  role: UserRole;
}

export function toPublicUser(user: Pick<User, 'id' | 'email' | 'username' | 'role'>): PublicUser {
  return { id: user.id, email: user.email, username: user.username, role: user.role };
}

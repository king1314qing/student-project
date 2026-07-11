import { Injectable } from '@nestjs/common';
import { User } from '@prisma/client';
import { toPublicUser, PublicUser } from './dto/public-user.dto';
import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findByEmail(email);
  }

  async findPublicById(id: string): Promise<PublicUser | null> {
    const user = await this.usersRepository.findById(id);
    return user ? toPublicUser(user) : null;
  }

  create(data: { email: string; username?: string; passwordHash: string }): Promise<User> {
    return this.usersRepository.create({
      email: data.email,
      username: data.username,
      passwordHash: data.passwordHash,
    });
  }
}

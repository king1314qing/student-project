import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AppError } from '../../common/errors/app-error';
import { ErrorCode } from '../../common/constants/error-codes';
import { CreateManagedUserDto } from './dto/create-managed-user.dto';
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

  async listPublic(): Promise<Array<PublicUser & { createdAt: Date }>> {
    const users = await this.usersRepository.findMany();
    return users.map((user) => ({ ...toPublicUser(user), createdAt: user.createdAt }));
  }

  async createManaged(dto: CreateManagedUserDto): Promise<PublicUser> {
    try {
      const user = await this.usersRepository.create({
        email: dto.email.trim().toLowerCase(),
        username: dto.username?.trim() || undefined,
        passwordHash: await bcrypt.hash(dto.password, 12),
        role: dto.role,
      });
      return toPublicUser(user);
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError(ErrorCode.UserEmailAlreadyExists, 'An account with this email already exists', HttpStatus.CONFLICT);
      }
      throw error;
    }
  }
}

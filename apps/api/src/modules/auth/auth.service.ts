import { Injectable, UnauthorizedException, ConflictException, Optional } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient, Prisma } from '@prisma/client';
import { hashPassword, verifyPassword } from './password.util';

@Injectable()
export class AuthService {
  private readonly prisma: PrismaClient;

  constructor(private jwtService: JwtService, @Optional() prisma?: PrismaClient) {
    this.prisma = prisma ?? new PrismaClient();
  }

  async login(body: { email: string; password: string }) {
    const user = await this.prisma.user.findUnique({ where: { email: body.email } });
    if (!user || !(await verifyPassword(body.password, user.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: this.jwtService.sign(payload),
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    };
  }

  async register(body: { email: string; password: string; name?: string }) {
    const hashed = await hashPassword(body.password);
    try {
      const user = await this.prisma.user.create({
        data: {
          email: body.email,
          password: hashed,
          name: body.name ?? body.email.split('@')[0],
        },
      });
      return {
        message: 'User registered successfully',
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }
}

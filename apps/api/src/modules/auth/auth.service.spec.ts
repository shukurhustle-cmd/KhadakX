import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthService } from './auth.service';
import { hashPassword, verifyPassword } from './password.util';

describe('AuthService', () => {
  const jwtService = { sign: jest.fn(() => 'signed-jwt') } as unknown as JwtService;
  let findUnique: jest.Mock;
  let create: jest.Mock;
  let service: AuthService;
  let user: { id: string; email: string; password: string; name: string; role: string; createdAt: Date; updatedAt: Date };

  beforeAll(async () => {
    user = {
      id: 'user-1',
      email: 'user@test.com',
      password: await hashPassword('correct-password'),
      name: 'Test User',
      role: 'CUSTOMER',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  });

  beforeEach(() => {
    jest.clearAllMocks();
    findUnique = jest.fn();
    create = jest.fn();
    service = new AuthService(jwtService, {
      user: { findUnique, create },
    } as never);
  });

  describe('login', () => {
    it('returns a signed token and safe user payload for valid credentials', async () => {
      findUnique.mockResolvedValue(user);

      const result = await service.login({ email: user.email, password: 'correct-password' });

      expect(findUnique).toHaveBeenCalledWith({ where: { email: user.email } });
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: user.id, email: user.email, role: user.role });
      expect(result.access_token).toBe('signed-jwt');
      expect(result.user).not.toHaveProperty('password');
      expect(result.user).toMatchObject({ id: user.id, email: user.email });
    });

    it('rejects an unknown email without leaking which part failed', async () => {
      findUnique.mockResolvedValue(null);

      await expect(service.login({ email: 'ghost@test.com', password: 'whatever-pass' })).rejects.toThrow(
        new UnauthorizedException('Invalid email or password'),
      );
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('rejects a wrong password', async () => {
      findUnique.mockResolvedValue(user);

      await expect(service.login({ email: user.email, password: 'wrong-password' })).rejects.toThrow(
        UnauthorizedException,
      );
      expect(jwtService.sign).not.toHaveBeenCalled();
    });
  });

  describe('register', () => {
    it('persists a scrypt-hashed password and returns the user without secrets', async () => {
      create.mockImplementation(async ({ data }: { data: { email: string; password: string; name?: string } }) => ({
        ...user,
        ...data,
      }));

      const result = await service.register({
        email: 'new@test.com',
        password: 'super-secret-123',
        name: 'New User',
      });

      expect(create).toHaveBeenCalledTimes(1);
      const data = create.mock.calls[0][0].data;
      expect(data.password).not.toBe('super-secret-123');
      expect(data.password).toMatch(/^scrypt:/);
      await expect(verifyPassword('super-secret-123', data.password)).resolves.toBe(true);
      expect(result.user).toMatchObject({ email: 'new@test.com', name: 'New User' });
    });

    it('maps a unique-constraint violation to a conflict response', async () => {
      create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' }));

      await expect(service.register({ email: 'taken@test.com', password: 'super-secret-123' })).rejects.toThrow(
        ConflictException,
      );
    });

    it('rethrows unexpected database errors', async () => {
      create.mockRejectedValue(new Error('connection refused'));

      await expect(service.register({ email: 'x@test.com', password: 'super-secret-123' })).rejects.toThrow(
        'connection refused',
      );
    });
  });

  it('hashes are salted and verifiable', async () => {
    const a = await hashPassword('same-input');
    const b = await hashPassword('same-input');
    expect(a).not.toBe(b);
    await expect(verifyPassword('same-input', a)).resolves.toBe(true);
    await expect(verifyPassword('different-input', a)).resolves.toBe(false);
  });
});

import { PasswordHasher } from '@nestjs/authentication';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StorageDisk } from '@nestjs/storage';
import { Test } from '@nestjs/testing';
import { FilesRepository } from '../files/files.repository.js';
import { RolesRepository } from '../roles/roles.repository.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

const row = (id: number) => ({
  id,
  name: 'Jane Doe',
  email: `jane${id}@example.com`,
  passwordHash: 'secret-hash',
  roleId: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

describe('UsersService', () => {
  const repository = {
    create: vi.fn(),
    findAfter: vi.fn(),
    findById: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const files = { findFor: vi.fn() };
  const hasher = new PasswordHasher({ logN: 10 });
  let service: UsersService;

  beforeEach(async () => {
    vi.resetAllMocks();
    files.findFor.mockResolvedValue([]);
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: UsersRepository, useValue: repository },
        { provide: RolesRepository, useValue: {} },
        { provide: FilesRepository, useValue: files },
        { provide: StorageDisk, useValue: { url: vi.fn() } },
        { provide: PasswordHasher, useValue: hasher },
      ],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it('stores a hash of the password and never returns it', async () => {
    repository.create.mockResolvedValue(row(1));

    const user = await service.create({
      name: 'Jane Doe',
      email: 'jane1@example.com',
      password: 'passw0rd!',
    });

    const stored = repository.create.mock.calls[0][0];
    expect(stored).not.toHaveProperty('password');
    expect(await hasher.verify('passw0rd!', stored.passwordHash)).toBe(true);
    expect(user).not.toHaveProperty('passwordHash');
  });

  it('returns a cursor only when there is a next page', async () => {
    repository.findAfter.mockResolvedValueOnce([row(1), row(2), row(3)]);
    const first = await service.list({ limit: 2 });
    expect(first.items.map((user) => user.id)).toEqual([1, 2]);
    expect(first.nextCursor).toBe(2);

    repository.findAfter.mockResolvedValueOnce([row(3)]);
    const last = await service.list({ limit: 2, cursor: 2 });
    expect(last.nextCursor).toBeNull();
  });

  it("refuses to change someone else's account", async () => {
    await expect(service.update(row(1), 2, { name: 'New' })).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.remove(row(1), 2)).rejects.toThrow(ForbiddenException);
    expect(repository.update).not.toHaveBeenCalled();
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('answers not found for a missing user', async () => {
    repository.findById.mockResolvedValue(null);
    repository.update.mockResolvedValue(false);
    repository.delete.mockResolvedValue(false);

    await expect(service.findOne(row(1), 1)).rejects.toThrow(NotFoundException);
    await expect(service.update(row(1), 1, { name: 'New' })).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.remove(row(1), 1)).rejects.toThrow(NotFoundException);
  });
});

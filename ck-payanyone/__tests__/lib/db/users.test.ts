import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}))

vi.mock('bcryptjs', () => ({
  default: {
    hash: vi.fn().mockResolvedValue('hashed_password'),
    compare: vi.fn().mockResolvedValue(true),
  },
}))

import { createUser, getUserByEmail, verifyPassword } from '@/lib/db/users'
import { prisma } from '@/lib/prisma'

describe('createUser', () => {
  it('hashes password and creates user with balance', async () => {
    const mockUser = { id: '1', email: 'test@example.com', balance: {} }
    vi.mocked(prisma.user.create).mockResolvedValue(mockUser as any)

    const result = await createUser({
      email: 'Test@Example.COM',
      password: 'Password1!',
      displayName: 'Test User',
      legalName: 'Test Legal',
      dob: '1990-01-01',
      ssnLast4: '1234',
    })

    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'test@example.com',
          passwordHash: 'hashed_password',
          balance: { create: {} },
        }),
      })
    )
    expect(result).toBe(mockUser)
  })
})

describe('verifyPassword', () => {
  it('returns true for correct password', async () => {
    const result = await verifyPassword('Password1!', 'hashed_password')
    expect(result).toBe(true)
  })
})

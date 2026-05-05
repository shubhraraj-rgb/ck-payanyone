import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    balance: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    transaction: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

import { createInvite, getPendingInviteByToken, expireInvites } from '@/lib/db/invites'
import { prisma } from '@/lib/prisma'

describe('createInvite', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates an invite transaction for a phone number', async () => {
    vi.mocked(prisma.balance.findUnique).mockResolvedValue({ ckBalance: 200 } as any)
    vi.mocked(prisma.$transaction).mockImplementation(async (fn: any) => fn(prisma))
    vi.mocked(prisma.balance.update).mockResolvedValue({} as any)
    vi.mocked(prisma.transaction.create).mockResolvedValue({
      id: 'txn-1',
      type: 'INVITE',
      status: 'PENDING',
      invitePhone: '+12025551234',
    } as any)

    const result = await createInvite({
      senderId: 'user-a',
      phone: '+12025551234',
      amount: 50,
      note: 'Here you go',
    })

    expect(result.type).toBe('INVITE')
    expect(result.invitePhone).toBe('+12025551234')
  })

  it('throws when sender has insufficient balance', async () => {
    vi.mocked(prisma.balance.findUnique).mockResolvedValue({ ckBalance: 10 } as any)
    vi.mocked(prisma.$transaction).mockImplementation(async (fn: any) => fn(prisma))

    await expect(
      createInvite({ senderId: 'user-a', phone: '+12025551234', amount: 50 })
    ).rejects.toThrow('Insufficient balance')
  })
})

describe('getPendingInviteByToken', () => {
  it('returns a pending invite by token', async () => {
    vi.mocked(prisma.transaction.findFirst).mockResolvedValue({
      id: 'txn-1',
      inviteToken: 'abc',
      status: 'PENDING',
    } as any)

    const result = await getPendingInviteByToken('abc')
    expect(result?.inviteToken).toBe('abc')
  })

  it('returns null when token not found', async () => {
    vi.mocked(prisma.transaction.findFirst).mockResolvedValue(null)
    const result = await getPendingInviteByToken('invalid')
    expect(result).toBeNull()
  })
})

describe('expireInvites', () => {
  it('returns count of expired invites', async () => {
    vi.mocked(prisma.transaction.findMany).mockResolvedValue([])
    const count = await expireInvites()
    expect(count).toBe(0)
  })
})

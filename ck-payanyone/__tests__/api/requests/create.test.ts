import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    moneyRequest: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    balance: {
      findUnique: vi.fn(),
    },
  },
}))

import { createRequest, listPendingRequests } from '@/lib/db/requests'
import { prisma } from '@/lib/prisma'

describe('createRequest', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates a money request and returns it', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: 'user-b',
      handle: 'alice',
    } as any)

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    const mockRequest = {
      id: 'req-1',
      requesterId: 'user-a',
      requesteeId: 'user-b',
      amount: 50,
      note: 'Dinner',
      status: 'PENDING',
      expiresAt,
    }
    vi.mocked(prisma.moneyRequest.create).mockResolvedValue(mockRequest as any)

    const result = await createRequest({
      requesterId: 'user-a',
      requesteeHandle: 'alice',
      amount: 50,
      note: 'Dinner',
    })

    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { handle: 'alice' } })
    expect(prisma.moneyRequest.create).toHaveBeenCalled()
    expect(result.status).toBe('PENDING')
  })

  it('throws when requestee handle does not exist', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
    await expect(
      createRequest({ requesterId: 'user-a', requesteeHandle: 'ghost', amount: 10 })
    ).rejects.toThrow('User not found')
  })

  it('throws when requestee is the same as requester', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'user-a', handle: 'self' } as any)
    await expect(
      createRequest({ requesterId: 'user-a', requesteeHandle: 'self', amount: 10 })
    ).rejects.toThrow('Cannot request money from yourself')
  })
})

describe('listPendingRequests', () => {
  it('returns pending requests for a user', async () => {
    const mockRequests = [{ id: 'req-1', status: 'PENDING' }]
    vi.mocked(prisma.moneyRequest.findMany).mockResolvedValue(mockRequests as any)

    const result = await listPendingRequests('user-a')
    expect(result).toEqual(mockRequests)
  })
})

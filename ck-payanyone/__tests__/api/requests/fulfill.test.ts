import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    moneyRequest: {
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    balance: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    transaction: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

import { fulfillRequest, declineRequest, expireRequests } from '@/lib/db/requests'
import { prisma } from '@/lib/prisma'

describe('fulfillRequest', () => {
  beforeEach(() => vi.clearAllMocks())

  it('throws when request not found', async () => {
    vi.mocked(prisma.moneyRequest.findUnique).mockResolvedValue(null)
    await expect(fulfillRequest('req-x', 'user-b')).rejects.toThrow('Request not found')
  })

  it('throws Forbidden when wrong requestee', async () => {
    vi.mocked(prisma.moneyRequest.findUnique).mockResolvedValue({
      id: 'req-1',
      requesteeId: 'user-b',
      requesterId: 'user-a',
      amount: 50,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 86400000),
    } as any)
    await expect(fulfillRequest('req-1', 'wrong-user')).rejects.toThrow('Forbidden')
  })

  it('throws when request already fulfilled', async () => {
    vi.mocked(prisma.moneyRequest.findUnique).mockResolvedValue({
      id: 'req-1',
      requesteeId: 'user-b',
      requesterId: 'user-a',
      amount: 50,
      status: 'FULFILLED',
      expiresAt: new Date(Date.now() + 86400000),
    } as any)
    await expect(fulfillRequest('req-1', 'user-b')).rejects.toThrow('Request is already FULFILLED')
  })
})

describe('declineRequest', () => {
  it('declines a pending request', async () => {
    vi.mocked(prisma.moneyRequest.findUnique).mockResolvedValue({
      id: 'req-1',
      requesteeId: 'user-b',
      status: 'PENDING',
    } as any)
    vi.mocked(prisma.moneyRequest.update).mockResolvedValue({ id: 'req-1', status: 'DECLINED' } as any)

    const result = await declineRequest('req-1', 'user-b')
    expect(result.status).toBe('DECLINED')
  })
})

describe('expireRequests', () => {
  it('bulk-updates expired requests', async () => {
    vi.mocked(prisma.moneyRequest.updateMany).mockResolvedValue({ count: 3 })
    const count = await expireRequests()
    expect(count).toBe(3)
  })
})

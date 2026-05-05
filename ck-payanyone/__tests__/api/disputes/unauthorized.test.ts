import { describe, it, expect, vi, beforeEach } from 'vitest'
import { POST as postUnauthorized } from '@/app/api/disputes/unauthorized/route'
import { POST as postRefund } from '@/app/api/disputes/refund/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/auth', () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: 'user-a' } }),
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    transaction: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'txn-1',
        receiverId: 'user-a',
        senderId: 'user-b',
        amount: 50,
      }),
    },
    dispute: {
      create: vi.fn().mockResolvedValue({ id: 'dispute-1', type: 'UNAUTHORIZED' }),
    },
  },
}))
vi.mock('@/lib/db/notifications', () => ({
  createNotification: vi.fn().mockResolvedValue({}),
}))

function makeReq(url: string, body: object) {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('POST /api/disputes/unauthorized', () => {
  it('creates a dispute and returns 201', async () => {
    const res = await postUnauthorized(
      makeReq('http://localhost/api/disputes/unauthorized', {
        transactionId: 'txn-1',
        reason: 'I did not make this payment at all',
      })
    )
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.disputeId).toBe('dispute-1')
  })
})

describe('POST /api/disputes/refund', () => {
  it('creates a refund request and returns 201', async () => {
    // For refund, the sender is user-a (the one requesting refund)
    const { prisma } = await import('@/lib/prisma')
    vi.mocked(prisma.transaction.findUnique).mockResolvedValueOnce({
      id: 'txn-1',
      receiverId: 'user-b',
      senderId: 'user-a',  // sender requests the refund
      amount: 50,
    } as any)
    vi.mocked(prisma.dispute.create).mockResolvedValueOnce({ id: 'dispute-2', type: 'REFUND_REQUEST' } as any)

    const res = await postRefund(
      makeReq('http://localhost/api/disputes/refund', {
        transactionId: 'txn-1',
        reason: 'Wrong amount sent',
      })
    )
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.disputeId).toBeDefined()
  })
})

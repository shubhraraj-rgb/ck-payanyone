import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    transaction: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    balance: { findUnique: vi.fn(), update: vi.fn() },
    user: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}))

import {
  getTransactionById,
  getUserTransactions,
  cancelTransaction,
  searchTransactions,
} from '@/lib/db/transactions'
import { prisma } from '@/lib/prisma'

const mockTx = {
  id: 'txn-abc',
  senderId: 'user-1',
  receiverId: 'user-2',
  amount: 1000,
  status: 'CREATED',
  sender: { displayName: 'Alice', handle: 'alice', email: 'alice@test.com' },
  receiver: { displayName: 'Bob', handle: 'bob', email: 'bob@test.com' },
}

describe('getTransactionById', () => {
  it('returns the transaction with sender and receiver', async () => {
    vi.mocked(prisma.transaction.findUnique).mockResolvedValue(mockTx as any)
    const result = await getTransactionById('txn-abc')
    expect(prisma.transaction.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'txn-abc' } }))
    expect(result).toBe(mockTx)
  })
})

describe('getUserTransactions', () => {
  it('queries where user is sender or receiver', async () => {
    vi.mocked(prisma.transaction.findMany).mockResolvedValue([mockTx] as any)
    await getUserTransactions('user-1', {})
    expect(prisma.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ OR: [{ senderId: 'user-1' }, { receiverId: 'user-1' }] }) })
    )
  })

  it('applies sent filter', async () => {
    vi.mocked(prisma.transaction.findMany).mockResolvedValue([] as any)
    await getUserTransactions('user-1', { direction: 'sent' })
    expect(prisma.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ senderId: 'user-1' }) })
    )
  })
})

describe('cancelTransaction', () => {
  it('updates status to CANCELLED', async () => {
    vi.mocked(prisma.transaction.update).mockResolvedValue({ ...mockTx, status: 'CANCELLED' } as any)
    const result = await cancelTransaction('txn-abc', 'user-1')
    expect(prisma.transaction.update).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'txn-abc', senderId: 'user-1' }),
      data: expect.objectContaining({ status: 'CANCELLED' }),
    }))
    expect(result.status).toBe('CANCELLED')
  })
})

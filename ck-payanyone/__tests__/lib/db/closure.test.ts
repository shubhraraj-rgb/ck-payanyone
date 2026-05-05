import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    transaction: { findFirst: vi.fn() },
    balance: { findUnique: vi.fn() },
    user: { update: vi.fn() },
    moneyRequest: { updateMany: vi.fn() },
    fundingSource: { deleteMany: vi.fn() },
    blockedUser: { deleteMany: vi.fn() },
    device: { deleteMany: vi.fn() },
  },
}))

import { checkClosurePreconditions } from '@/lib/db/closure'
import { prisma } from '@/lib/prisma'

describe('checkClosurePreconditions', () => {
  it('returns error if pending transaction exists', async () => {
    vi.mocked(prisma.transaction.findFirst).mockResolvedValue({ id: 'txn-1' } as any)
    const result = await checkClosurePreconditions('user-1')
    expect(result.canClose).toBe(false)
    expect(result.reason).toContain('pending')
  })

  it('returns error if CK balance > 0', async () => {
    vi.mocked(prisma.transaction.findFirst).mockResolvedValue(null)
    vi.mocked(prisma.balance.findUnique).mockResolvedValue({ ckBalance: 10, ckMoneyBalance: 0, ckInvestFiatBalance: 0, ckInvestCryptoValue: 0 } as any)
    const result = await checkClosurePreconditions('user-1')
    expect(result.canClose).toBe(false)
    expect(result.reason).toContain('balance')
  })

  it('returns canClose=true when all clear', async () => {
    vi.mocked(prisma.transaction.findFirst).mockResolvedValue(null)
    vi.mocked(prisma.balance.findUnique).mockResolvedValue({ ckBalance: 0, ckMoneyBalance: 0, ckInvestFiatBalance: 0, ckInvestCryptoValue: 0 } as any)
    const result = await checkClosurePreconditions('user-1')
    expect(result.canClose).toBe(true)
  })
})

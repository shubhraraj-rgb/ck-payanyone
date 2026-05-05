import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    balance: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}))

import { getBalance } from '@/lib/db/balances'
import { prisma } from '@/lib/prisma'

describe('getBalance', () => {
  it('returns balance for a user', async () => {
    const mockBalance = { ckBalance: 100, ckMoneyBalance: 0, ckInvestFiatBalance: 0, ckInvestCryptoValue: 0 }
    vi.mocked(prisma.balance.findUnique).mockResolvedValue(mockBalance as any)

    const result = await getBalance('user-1')
    expect(prisma.balance.findUnique).toHaveBeenCalledWith({ where: { userId: 'user-1' } })
    expect(result).toBe(mockBalance)
  })

  it('returns null if no balance found', async () => {
    vi.mocked(prisma.balance.findUnique).mockResolvedValue(null)
    const result = await getBalance('user-2')
    expect(result).toBeNull()
  })
})

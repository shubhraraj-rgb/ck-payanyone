import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    balance: { findUnique: vi.fn(), update: vi.fn() },
    cryptoHolding: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  },
}))

vi.mock('@/lib/crypto-prices', () => ({
  getPrice: vi.fn().mockReturnValue(65000),
  CRYPTO_ASSETS: ['BTC', 'ETH'],
}))

import { buyCrypto } from '@/lib/db/invest'
import { prisma } from '@/lib/prisma'

describe('buyCrypto', () => {
  beforeEach(() => vi.clearAllMocks())

  it('throws if insufficient fiat balance', async () => {
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) => {
      vi.mocked(prisma.balance.findUnique).mockResolvedValue({ ckInvestFiatBalance: 10 } as any)
      return fn(prisma)
    })
    await expect(buyCrypto('user-1', 'BTC', 100)).rejects.toThrow('Insufficient invest fiat balance')
  })

  it('creates new holding when none exists', async () => {
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) => {
      vi.mocked(prisma.balance.findUnique).mockResolvedValue({ ckInvestFiatBalance: 1000 } as any)
      vi.mocked(prisma.balance.update).mockResolvedValue({} as any)
      vi.mocked(prisma.cryptoHolding.findFirst).mockResolvedValue(null)
      vi.mocked(prisma.cryptoHolding.create).mockResolvedValue({ id: 'h1', asset: 'BTC' } as any)
      return fn(prisma)
    })
    await buyCrypto('user-1', 'BTC', 100)
    expect(prisma.cryptoHolding.create).toHaveBeenCalled()
  })
})

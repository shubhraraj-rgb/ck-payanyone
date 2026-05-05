import { describe, it, expect, beforeEach, vi } from 'vitest'
import { POST } from '@/app/api/transactions/route'
import { NextRequest } from 'next/server'
import { setAchOverride } from '@/lib/ach-overrides'

vi.mock('@/lib/auth', () => ({
  auth: vi.fn(),
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    balance: { findUnique: vi.fn(), update: vi.fn() },
    transaction: { findFirst: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(),
  },
}))
vi.mock('@/lib/db/transactions', () => ({
  getTransactionByIdempotencyKey: vi.fn().mockResolvedValue(null),
  findRecentDuplicate: vi.fn().mockResolvedValue(null),
}))
vi.mock('@/lib/db/balances', () => ({
  getWeeklySentAmount: vi.fn().mockResolvedValue(0),
}))
vi.mock('@/lib/payment-simulator', () => ({
  PaymentSimulator: { dispatch: vi.fn().mockResolvedValue(undefined) },
}))

// Import mocked modules so we can configure them per test
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { getWeeklySentAmount } from '@/lib/db/balances'

const mockAuth = vi.mocked(auth)
const mockPrismaUserFindUnique = vi.mocked(prisma.user.findUnique)
const mockPrismaBalanceFindUnique = vi.mocked(prisma.balance.findUnique)
const mockGetWeeklySentAmount = vi.mocked(getWeeklySentAmount)

function makeReq(body: object) {
  return new NextRequest('http://localhost/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// idempotencyKey must be a valid RFC-4122 UUID per schema
const BASE_IDEM_KEY = 'a1b2c3d4-e5f6-4a7b-8c9d-e0f1a2b3c4d5'

const baseBody = {
  idempotencyKey: BASE_IDEM_KEY,
  recipientType: 'HANDLE',
  recipientValue: '@bob',
  amountCents: 1000,
  fundingSource: 'CK_BALANCE',
  note: '',
}

beforeEach(() => {
  vi.clearAllMocks()
  // Default: authenticated as user-a
  mockAuth.mockResolvedValue({ user: { id: 'user-a' } } as any)
  // Default: no weekly sent
  mockGetWeeklySentAmount.mockResolvedValue(0)
})

describe('send route edge cases', () => {
  it('returns 400 with code SELF_SEND when sender sends to themselves', async () => {
    // HANDLE lookup returns user-a (same as sender)
    mockPrismaUserFindUnique.mockResolvedValueOnce({ id: 'user-a' } as any)

    const res = await POST(makeReq(baseBody))
    const json = await res.json()

    expect(res.status).toBe(400)
    expect(json.code).toBe('SELF_SEND')
    expect(json.message).toBe('You cannot send money to yourself.')
  })

  it('returns 403 with code ACCOUNT_RESTRICTED when sender is restricted', async () => {
    // First call: recipient lookup returns user-b
    mockPrismaUserFindUnique.mockResolvedValueOnce({ id: 'user-b' } as any)
    // Second call: sender lookup returns restricted
    mockPrismaUserFindUnique.mockResolvedValueOnce({ kycTier: 'VERIFIED', isRestricted: true } as any)

    const res = await POST(makeReq(baseBody))
    const json = await res.json()

    expect(res.status).toBe(403)
    expect(json.code).toBe('ACCOUNT_RESTRICTED')
    expect(json.message).toContain('restricted')
    expect(json.supportUrl).toBe('/support')
  })

  it('returns 422 with code WEEKLY_LIMIT_REACHED when weekly limit is exceeded', async () => {
    // Recipient lookup: user-b
    mockPrismaUserFindUnique.mockResolvedValueOnce({ id: 'user-b' } as any)
    // Sender lookup: UNVERIFIED, not restricted — limit is 29999 cents ($299.99)
    mockPrismaUserFindUnique.mockResolvedValueOnce({ kycTier: 'UNVERIFIED', isRestricted: false } as any)
    // Already sent $300 (= 30000 cents) — exceeds UNVERIFIED limit of 29999 cents
    mockGetWeeklySentAmount.mockResolvedValue(300)
    // Balance record for weeklyResetAt
    mockPrismaBalanceFindUnique.mockResolvedValueOnce({
      weeklyResetAt: new Date('2026-05-05T00:00:00Z'),
    } as any)

    const res = await POST(makeReq(baseBody))
    const json = await res.json()

    expect(res.status).toBe(422)
    expect(json.code).toBe('WEEKLY_LIMIT_REACHED')
    expect(json.message).toContain('weekly send limit')
    expect(typeof json.resetDay).toBe('string')
  })

  it('returns 402 with code INSUFFICIENT_BALANCE when CK_BALANCE is too low', async () => {
    // Recipient lookup: user-b
    mockPrismaUserFindUnique.mockResolvedValueOnce({ id: 'user-b' } as any)
    // Sender: VERIFIED, not restricted
    mockPrismaUserFindUnique.mockResolvedValueOnce({ kycTier: 'VERIFIED', isRestricted: false } as any)
    // Weekly: 0 sent — no limit issue
    mockGetWeeklySentAmount.mockResolvedValue(0)
    // No duplicate
    // Balance: only $5.00 available, trying to send $10.00 (1000 cents)
    mockPrismaBalanceFindUnique.mockResolvedValueOnce({ ckBalance: 5.0 } as any)

    const res = await POST(makeReq({ ...baseBody, fundingSource: 'CK_BALANCE' }))
    const json = await res.json()

    expect(res.status).toBe(402)
    expect(json.code).toBe('INSUFFICIENT_BALANCE')
    expect(json.message).toBe('Not enough balance.')
    expect(json.fundingOptions).toContain('ADD_MONEY')
    expect(json.fundingOptions).toContain('LINK_BANK')
  })

  it('returns 422 with code ACH_RETURN and rCode R01 when ACH override is set', async () => {
    // Set ACH override for user-a BEFORE making the request
    setAchOverride('user-a', 'R01')

    // Recipient lookup: user-b
    mockPrismaUserFindUnique.mockResolvedValueOnce({ id: 'user-b' } as any)
    // Sender: VERIFIED, not restricted
    mockPrismaUserFindUnique.mockResolvedValueOnce({ kycTier: 'VERIFIED', isRestricted: false } as any)
    // Weekly: 0 sent
    mockGetWeeklySentAmount.mockResolvedValue(0)

    const res = await POST(makeReq({ ...baseBody, fundingSource: 'BANK' }))
    const json = await res.json()

    expect(res.status).toBe(422)
    expect(json.code).toBe('ACH_RETURN')
    expect(json.rCode).toBe('R01')
    expect(json.message).toBe('Insufficient funds in your linked bank account.')
  })

  describe('UC-51: re-KYC grace period', () => {
    it('allows sends within grace period but returns reKycWarning', async () => {
      const { auth } = await import('@/lib/auth')
      vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'user-a' } } as any)

      const { prisma } = await import('@/lib/prisma')
      // Recipient lookup
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: 'user-b' } as any)
      // Sender lookup — within grace period (10 days from now)
      const gracePeriodEnd = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        kycTier: 'VERIFIED',
        isRestricted: false,
        reKycRequiredAt: gracePeriodEnd,
      } as any)
      // Balance check
      vi.mocked(prisma.balance.findUnique).mockResolvedValueOnce({ ckBalance: 999.99 } as any)
      // $transaction mock
      vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) =>
        fn({
          balance: { update: vi.fn().mockResolvedValue({}) },
          transaction: { create: vi.fn().mockResolvedValue({ id: 'txn-grace', amount: 10, status: 'CREATED' }) },
        })
      )

      const res = await POST(makeReq({ ...baseBody }))
      expect(res.status).toBe(201)
      const json = await res.json()
      expect(json.reKycWarning).toBe(true)
    })

    it('blocks sends when grace period has elapsed', async () => {
      const { auth } = await import('@/lib/auth')
      vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'user-a' } } as any)

      const { prisma } = await import('@/lib/prisma')
      // Recipient lookup
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: 'user-b' } as any)
      // Sender lookup — past deadline (1 day ago)
      const pastDeadline = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        kycTier: 'VERIFIED',
        isRestricted: false,
        reKycRequiredAt: pastDeadline,
      } as any)

      const res = await POST(makeReq({ ...baseBody }))
      expect(res.status).toBe(403)
      const json = await res.json()
      expect(json.code).toBe('REKYC_REQUIRED')
    })
  })

  it('ACH override is consumed — second request with BANK succeeds (override cleared)', async () => {
    // No override set — should not block

    // Recipient lookup: user-b
    mockPrismaUserFindUnique.mockResolvedValueOnce({ id: 'user-b' } as any)
    // Sender: VERIFIED, not restricted
    mockPrismaUserFindUnique.mockResolvedValueOnce({ kycTier: 'VERIFIED', isRestricted: false } as any)
    // Weekly: 0 sent
    mockGetWeeklySentAmount.mockResolvedValue(0)
    // No duplicate check needed (findRecentDuplicate already mocked to null)
    // $transaction mock to succeed
    const fakeTxn = { id: 'txn-1', amount: 10, sender: {}, receiver: {} }
    vi.mocked(prisma.$transaction).mockResolvedValueOnce(fakeTxn as any)

    const res = await POST(makeReq({ ...baseBody, fundingSource: 'BANK' }))

    // Should not be an ACH_RETURN since no override is set
    expect(res.status).toBe(201)
  })
})

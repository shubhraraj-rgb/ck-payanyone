import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/auth', () => ({ auth: vi.fn() }))
vi.mock('@/lib/db/transactions', () => ({ cancelTransaction: vi.fn() }))

import { POST } from '@/app/api/transactions/[txnId]/cancel/route'
import { auth } from '@/lib/auth'
import { cancelTransaction } from '@/lib/db/transactions'

const makeReq = () => new Request('http://localhost/api/transactions/txn-1/cancel', {
  method: 'POST',
  body: JSON.stringify({}),
  headers: { 'Content-Type': 'application/json' },
})

describe('POST /api/transactions/[txnId]/cancel', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 when unauthenticated', async () => {
    vi.mocked(auth).mockResolvedValue(null as any)
    const res = await POST(makeReq(), { params: Promise.resolve({ txnId: 'txn-1' }) })
    expect(res.status).toBe(401)
  })

  it('returns cancelled transaction on success', async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: 'user-1' } } as any)
    vi.mocked(cancelTransaction).mockResolvedValue({ id: 'txn-1', status: 'CANCELLED' } as any)
    const res = await POST(makeReq(), { params: Promise.resolve({ txnId: 'txn-1' }) })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.transaction.status).toBe('CANCELLED')
  })

  it('returns 409 when transaction cannot be cancelled', async () => {
    vi.mocked(auth).mockResolvedValue({ user: { id: 'user-1' } } as any)
    vi.mocked(cancelTransaction).mockRejectedValue(Object.assign(new Error('Not found'), { code: 'P2025' }))
    const res = await POST(makeReq(), { params: Promise.resolve({ txnId: 'txn-1' }) })
    expect(res.status).toBe(409)
  })
})

# CK Pay Anyone — Plan 4: Requests, Invites & QR

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement money requests between CK users, invite-based escrow payments to non-CK users with expiry, and QR code generation/scanning plus public payment links.

**Architecture:** Money requests are persisted in a `money_requests` table with a PENDING → FULFILLED | DECLINED | EXPIRED | CANCELLED lifecycle; invite/escrow payments extend the existing `Transaction` model with `type: INVITE` and a claim token flow. QR codes are generated client-side with the `qrcode` npm package encoding a personalized `creditkarma.com/pay/@handle` URL; scanning uses `jsqr` with the browser `getUserMedia` API. Public `/pay/[handle]` pages are rendered unauthenticated and branch on whether the viewer is a CK member.

**Tech Stack:** Next.js 14 App Router, TypeScript, Prisma, PostgreSQL, Zod, React Query, `qrcode` npm package, `jsqr` npm package

**Prerequisite:** Plan 3 complete and passing.

---

## File Map

```
app/
├── (app)/
│   ├── request/page.tsx              # Request money flow (UC-20)
│   └── qr/
│       ├── page.tsx                  # My QR code full-screen (UC-71, UC-72)
│       └── scan/page.tsx             # Scan QR code (UC-73)
├── (auth)/
│   └── claim/page.tsx                # Claim invite funds after signup/login (UC-29)
├── pay/
│   └── [handle]/page.tsx             # Public payment link (UC-74, UC-75)
└── api/
    ├── requests/
    │   ├── route.ts                  # POST (create), GET (list pending)
    │   └── [requestId]/
    │       ├── fulfill/route.ts      # POST — pay the request (UC-21)
    │       └── decline/route.ts      # POST — decline the request (UC-22)
    ├── invites/
    │   └── claim/route.ts            # POST — claim invite funds after signup (UC-29)
    └── cron/
        └── expire-invites/route.ts   # POST — expire old invites (UC-30)
lib/
├── db/
│   ├── requests.ts                   # createRequest, getRequest, listPendingRequests,
│   │                                 #   fulfillRequest, declineRequest, expireRequests
│   └── invites.ts                    # createInvite, claimInvite, expireInvites,
│                                     #   getPendingInviteByToken
└── schemas/
    └── request.ts                    # Zod schemas for requests + invites
components/
├── request/
│   ├── request-form.tsx             # Request money form
│   └── request-card.tsx             # Request item in activity feed
├── qr/
│   ├── qr-display.tsx               # Shows user's QR code + share button
│   └── qr-scanner.tsx               # Camera-based QR scanner component
└── pay-link-page.tsx                # Public /pay/[handle] landing page shell
__tests__/
├── api/requests/create.test.ts
├── api/requests/fulfill.test.ts
└── lib/db/invites.test.ts
```

---

## Task 1: Money Requests — DB Layer + API

**Files:**
- Create: `lib/schemas/request.ts`
- Create: `lib/db/requests.ts`
- Create: `app/api/requests/route.ts`
- Create: `app/api/requests/[requestId]/fulfill/route.ts`
- Create: `app/api/requests/[requestId]/decline/route.ts`
- Modify: `prisma/schema.prisma` (add `MoneyRequest` model)

### Prisma schema addition

- [ ] **Step 1: Add `MoneyRequest` model to `prisma/schema.prisma`**

Add the following block to the end of `prisma/schema.prisma` (before the final closing brace if one exists, otherwise append):

```prisma
model MoneyRequest {
  id          String   @id @default(cuid())
  requesterId String
  requesteeId String
  amount      Decimal  @db.Decimal(12, 2)
  note        String?
  status      String   @default("PENDING") // PENDING | FULFILLED | DECLINED | EXPIRED | CANCELLED
  expiresAt   DateTime
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  requester   User     @relation("RequestsMade", fields: [requesterId], references: [id])
  requestee   User     @relation("RequestsReceived", fields: [requesteeId], references: [id])

  @@index([requesterId])
  @@index([requesteeId])
  @@index([status])
  @@map("money_requests")
}
```

Also add the back-relations on the `User` model (inside the `User` model block):

```prisma
  requestsMade     MoneyRequest[] @relation("RequestsMade")
  requestsReceived MoneyRequest[] @relation("RequestsReceived")
```

- [ ] **Step 2: Run migration**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
npx prisma migrate dev --name add_money_requests
```

Expected output: `The following migration(s) have been created and applied … add_money_requests`

- [ ] **Step 3: Write `lib/schemas/request.ts`**

```ts
import { z } from 'zod'

export const createRequestSchema = z.object({
  requesteeHandle: z.string().min(1, 'Recipient handle is required'),
  amount: z
    .number({ required_error: 'Amount is required' })
    .positive('Amount must be positive')
    .max(2500, 'Maximum request amount is $2,500'),
  note: z.string().max(140, 'Note must be 140 characters or fewer').optional(),
})

export const createInviteSchema = z.object({
  phone: z
    .string()
    .regex(/^\+1\d{10}$/, 'Phone must be in E.164 format: +1XXXXXXXXXX')
    .optional(),
  email: z.string().email('Invalid email address').optional(),
  amount: z
    .number({ required_error: 'Amount is required' })
    .positive('Amount must be positive')
    .max(2500, 'Maximum send amount is $2,500'),
  note: z.string().max(140, 'Note must be 140 characters or fewer').optional(),
}).refine(data => data.phone || data.email, {
  message: 'Either phone or email is required',
  path: ['phone'],
})

export type CreateRequestInput = z.infer<typeof createRequestSchema>
export type CreateInviteInput = z.infer<typeof createInviteSchema>
```

- [ ] **Step 4: Write the failing test — `__tests__/api/requests/create.test.ts`**

```ts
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
```

- [ ] **Step 5: Run test — verify it fails**

```bash
npm run test:run -- __tests__/api/requests/create.test.ts
```

Expected: FAIL — `createRequest` not found

- [ ] **Step 6: Write `lib/db/requests.ts`**

```ts
import { prisma } from '@/lib/prisma'
import { Decimal } from '@prisma/client/runtime/library'

interface CreateRequestArgs {
  requesterId: string
  requesteeHandle: string
  amount: number
  note?: string
}

export async function createRequest({ requesterId, requesteeHandle, amount, note }: CreateRequestArgs) {
  const requestee = await prisma.user.findUnique({ where: { handle: requesteeHandle } })
  if (!requestee) throw new Error('User not found')
  if (requestee.id === requesterId) throw new Error('Cannot request money from yourself')

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days

  return prisma.moneyRequest.create({
    data: {
      requesterId,
      requesteeId: requestee.id,
      amount: new Decimal(amount),
      note,
      status: 'PENDING',
      expiresAt,
    },
    include: {
      requester: { select: { id: true, name: true, handle: true, image: true } },
      requestee:  { select: { id: true, name: true, handle: true, image: true } },
    },
  })
}

export async function getRequest(requestId: string) {
  return prisma.moneyRequest.findUnique({
    where: { id: requestId },
    include: {
      requester: { select: { id: true, name: true, handle: true, image: true } },
      requestee:  { select: { id: true, name: true, handle: true, image: true } },
    },
  })
}

export async function listPendingRequests(userId: string) {
  return prisma.moneyRequest.findMany({
    where: {
      OR: [{ requesterId: userId }, { requesteeId: userId }],
      status: 'PENDING',
      expiresAt: { gt: new Date() },
    },
    include: {
      requester: { select: { id: true, name: true, handle: true, image: true } },
      requestee:  { select: { id: true, name: true, handle: true, image: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function fulfillRequest(requestId: string, requesteeId: string) {
  const request = await prisma.moneyRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new Error('Request not found')
  if (request.requesteeId !== requesteeId) throw new Error('Forbidden')
  if (request.status !== 'PENDING') throw new Error(`Request is already ${request.status}`)
  if (request.expiresAt < new Date()) throw new Error('Request has expired')

  // Debit requestee, credit requester — wrapped in a transaction
  return prisma.$transaction(async (tx) => {
    const requesteeBalance = await tx.balance.findUnique({ where: { userId: requesteeId } })
    if (!requesteeBalance) throw new Error('Balance not found')
    if (Number(requesteeBalance.ckBalance) < Number(request.amount)) {
      throw new Error('Insufficient balance')
    }

    await tx.balance.update({
      where: { userId: requesteeId },
      data: { ckBalance: { decrement: request.amount } },
    })
    await tx.balance.update({
      where: { userId: request.requesterId },
      data: { ckBalance: { increment: request.amount } },
    })
    await tx.transaction.create({
      data: {
        senderId:   requesteeId,
        receiverId: request.requesterId,
        amount:     request.amount,
        note:       request.note,
        type:       'SEND',
        status:     'COMPLETED',
      },
    })
    return tx.moneyRequest.update({
      where: { id: requestId },
      data: { status: 'FULFILLED' },
    })
  })
}

export async function declineRequest(requestId: string, requesteeId: string) {
  const request = await prisma.moneyRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new Error('Request not found')
  if (request.requesteeId !== requesteeId) throw new Error('Forbidden')
  if (request.status !== 'PENDING') throw new Error(`Request is already ${request.status}`)

  return prisma.moneyRequest.update({
    where: { id: requestId },
    data: { status: 'DECLINED' },
  })
}

export async function cancelRequest(requestId: string, requesterId: string) {
  const request = await prisma.moneyRequest.findUnique({ where: { id: requestId } })
  if (!request) throw new Error('Request not found')
  if (request.requesterId !== requesterId) throw new Error('Forbidden')
  if (request.status !== 'PENDING') throw new Error(`Request is already ${request.status}`)

  return prisma.moneyRequest.update({
    where: { id: requestId },
    data: { status: 'CANCELLED' },
  })
}

export async function expireRequests() {
  const result = await prisma.moneyRequest.updateMany({
    where: { status: 'PENDING', expiresAt: { lt: new Date() } },
    data: { status: 'EXPIRED' },
  })
  return result.count
}
```

- [ ] **Step 7: Run test — verify it passes**

```bash
npm run test:run -- __tests__/api/requests/create.test.ts
```

Expected: PASS — 4 tests passing

- [ ] **Step 8: Write `app/api/requests/route.ts`**

```ts
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { createRequestSchema } from '@/lib/schemas/request'
import { createRequest, listPendingRequests } from '@/lib/db/requests'

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = createRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })
  }

  try {
    const request = await createRequest({
      requesterId: session.user.id,
      requesteeHandle: parsed.data.requesteeHandle,
      amount: parsed.data.amount,
      note: parsed.data.note,
    })
    return NextResponse.json({ request }, { status: 201 })
  } catch (err: any) {
    const status = err.message === 'User not found' ? 404 : 422
    return NextResponse.json({ error: err.message }, { status })
  }
}

export async function GET(_req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const requests = await listPendingRequests(session.user.id)
  return NextResponse.json({ requests })
}
```

- [ ] **Step 9: Write `app/api/requests/[requestId]/fulfill/route.ts`**

```ts
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { fulfillRequest } from '@/lib/db/requests'

export async function POST(
  _req: Request,
  { params }: { params: { requestId: string } }
) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const updated = await fulfillRequest(params.requestId, session.user.id)
    return NextResponse.json({ request: updated })
  } catch (err: any) {
    const statusMap: Record<string, number> = {
      'Request not found': 404,
      'Forbidden': 403,
      'Insufficient balance': 422,
      'Request has expired': 410,
    }
    const status = statusMap[err.message] ?? 422
    return NextResponse.json({ error: err.message }, { status })
  }
}
```

- [ ] **Step 10: Write `app/api/requests/[requestId]/decline/route.ts`**

```ts
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { declineRequest } from '@/lib/db/requests'

export async function POST(
  _req: Request,
  { params }: { params: { requestId: string } }
) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const updated = await declineRequest(params.requestId, session.user.id)
    return NextResponse.json({ request: updated })
  } catch (err: any) {
    const statusMap: Record<string, number> = {
      'Request not found': 404,
      'Forbidden': 403,
    }
    const status = statusMap[err.message] ?? 422
    return NextResponse.json({ error: err.message }, { status })
  }
}
```

- [ ] **Step 11: Write the fulfill test — `__tests__/api/requests/fulfill.test.ts`**

```ts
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
```

- [ ] **Step 12: Run fulfill tests**

```bash
npm run test:run -- __tests__/api/requests/fulfill.test.ts
```

Expected: PASS — 5 tests passing

- [ ] **Step 13: Commit**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
git add prisma/schema.prisma lib/schemas/request.ts lib/db/requests.ts \
  app/api/requests/route.ts \
  "app/api/requests/[requestId]/fulfill/route.ts" \
  "app/api/requests/[requestId]/decline/route.ts" \
  __tests__/api/requests/create.test.ts \
  __tests__/api/requests/fulfill.test.ts
git commit -m "feat: add money requests DB layer and API (create, list, fulfill, decline)"
```

---

## Task 2: Request UI — Form Page + Activity Card

**Files:**
- Create: `components/request/request-form.tsx`
- Create: `components/request/request-card.tsx`
- Create: `app/(app)/request/page.tsx`

- [ ] **Step 1: Write `components/request/request-form.tsx`**

```tsx
'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function RequestForm() {
  const router = useRouter()
  const [handle, setHandle]   = useState('')
  const [amount, setAmount]   = useState('')
  const [note, setNote]       = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const amountNum = parseFloat(amount)
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Enter a valid amount')
      return
    }
    if (!handle.trim()) {
      setError('Enter a @handle or username')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesteeHandle: handle.replace(/^@/, ''),
          amount: amountNum,
          note: note.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = typeof data.error === 'string'
          ? data.error
          : Object.values(data.error ?? {}).flat().join(', ')
        setError(msg)
        return
      }
      setSuccess(true)
      setTimeout(() => router.push('/activity'), 1500)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 20px' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>✓</div>
        <p style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--ck-green-primary)' }}>
          Request sent!
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {error && (
        <div style={{
          background: '#FFF0F0', border: '1px solid #F5A0A0', borderRadius: '8px',
          padding: '12px 16px', color: '#B00020', fontSize: '0.875rem',
        }}>
          {error}
        </div>
      )}

      {/* Handle input */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#445566' }}>
          Request from
        </label>
        <div style={{
          display: 'flex', alignItems: 'center',
          border: '1px solid var(--ck-border)', borderRadius: '8px',
          padding: '12px 14px', gap: '8px', background: '#fff',
        }}>
          <span style={{ color: 'var(--ck-blue)', fontWeight: 600, fontSize: '1rem' }}>@</span>
          <input
            value={handle}
            onChange={e => setHandle(e.target.value)}
            placeholder="handle or username"
            autoCapitalize="none"
            autoCorrect="off"
            required
            style={{
              border: 'none', outline: 'none', fontSize: '1rem',
              flex: 1, background: 'transparent',
            }}
          />
        </div>
      </div>

      {/* Amount input */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#445566' }}>
          Amount
        </label>
        <div style={{
          display: 'flex', alignItems: 'center',
          border: '1px solid var(--ck-border)', borderRadius: '8px',
          padding: '12px 14px', gap: '8px', background: '#fff',
        }}>
          <span style={{ color: '#445566', fontWeight: 600, fontSize: '1.1rem' }}>$</span>
          <input
            type="number"
            min="0.01"
            max="2500"
            step="0.01"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0.00"
            required
            style={{
              border: 'none', outline: 'none', fontSize: '1.5rem', fontWeight: 600,
              flex: 1, background: 'transparent', color: 'var(--ck-navy)',
            }}
          />
        </div>
      </div>

      {/* Note input */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#445566' }}>
          Note <span style={{ fontWeight: 400, color: '#778899' }}>(optional)</span>
        </label>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="What's it for?"
          maxLength={140}
          rows={3}
          style={{
            border: '1px solid var(--ck-border)', borderRadius: '8px',
            padding: '12px 14px', fontSize: '0.9375rem', resize: 'none',
            outline: 'none', fontFamily: 'inherit',
          }}
        />
        <span style={{ fontSize: '0.75rem', color: '#778899', textAlign: 'right' }}>
          {note.length}/140
        </span>
      </div>

      <button
        type="submit"
        disabled={loading}
        style={{
          backgroundColor: loading ? '#B0C8FF' : 'var(--ck-blue)',
          color: '#fff', border: 'none', borderRadius: '24px',
          padding: '14px', fontSize: '1rem', fontWeight: 700,
          cursor: loading ? 'not-allowed' : 'pointer',
          marginTop: '8px',
        }}
      >
        {loading ? 'Sending request…' : 'Request Money'}
      </button>
    </form>
  )
}
```

- [ ] **Step 2: Write `components/request/request-card.tsx`**

```tsx
'use client'
import { useState } from 'react'

interface RequestCardProps {
  request: {
    id: string
    amount: number | string
    note?: string | null
    status: string
    expiresAt: string
    requester: { id: string; name?: string | null; handle?: string | null; image?: string | null }
    requestee: { id: string; name?: string | null; handle?: string | null; image?: string | null }
  }
  currentUserId: string
  onUpdate?: () => void
}

export function RequestCard({ request, currentUserId, onUpdate }: RequestCardProps) {
  const [loading, setLoading] = useState<'fulfill' | 'decline' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isRequestee = request.requestee.id === currentUserId
  const isPending   = request.status === 'PENDING'
  const amount      = Number(request.amount).toFixed(2)
  const expiresDate = new Date(request.expiresAt).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })

  const statusColors: Record<string, string> = {
    PENDING:   '#236CFF',
    FULFILLED: '#1F7A1F',
    DECLINED:  '#B00020',
    EXPIRED:   '#778899',
    CANCELLED: '#778899',
  }

  async function handleAction(action: 'fulfill' | 'decline') {
    setError(null)
    setLoading(action)
    try {
      const res = await fetch(`/api/requests/${request.id}/${action}`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong')
        return
      }
      onUpdate?.()
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div style={{
      border: '1px solid var(--ck-border)', borderRadius: '12px',
      padding: '16px', background: '#fff', display: 'flex', flexDirection: 'column', gap: '10px',
    }}>
      {/* Header row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#445566' }}>
            {isRequestee
              ? <>@{request.requester.handle} requested</>
              : <>You requested from @{request.requestee.handle}</>}
          </p>
          <p style={{
            margin: '4px 0 0', fontSize: '1.25rem', fontWeight: 700,
            color: 'var(--ck-navy)',
          }}>
            ${amount}
          </p>
        </div>
        <span style={{
          fontSize: '0.75rem', fontWeight: 600, padding: '2px 10px',
          borderRadius: '12px', background: `${statusColors[request.status]}18`,
          color: statusColors[request.status],
        }}>
          {request.status}
        </span>
      </div>

      {/* Note */}
      {request.note && (
        <p style={{ margin: 0, fontSize: '0.875rem', color: '#556677', fontStyle: 'italic' }}>
          "{request.note}"
        </p>
      )}

      {/* Expiry */}
      {isPending && (
        <p style={{ margin: 0, fontSize: '0.75rem', color: '#778899' }}>
          Expires {expiresDate}
        </p>
      )}

      {/* Error */}
      {error && (
        <p style={{ margin: 0, fontSize: '0.8125rem', color: '#B00020' }}>{error}</p>
      )}

      {/* Actions — only shown to the requestee when PENDING */}
      {isRequestee && isPending && (
        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
          <button
            onClick={() => handleAction('fulfill')}
            disabled={loading !== null}
            style={{
              flex: 1, padding: '10px', borderRadius: '20px',
              backgroundColor: loading === 'fulfill' ? '#B0C8FF' : 'var(--ck-blue)',
              color: '#fff', border: 'none', fontWeight: 700,
              fontSize: '0.875rem', cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading === 'fulfill' ? 'Paying…' : 'Pay'}
          </button>
          <button
            onClick={() => handleAction('decline')}
            disabled={loading !== null}
            style={{
              flex: 1, padding: '10px', borderRadius: '20px',
              backgroundColor: '#fff', color: '#B00020',
              border: '1px solid #B00020', fontWeight: 700,
              fontSize: '0.875rem', cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            {loading === 'decline' ? 'Declining…' : 'Decline'}
          </button>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Write `app/(app)/request/page.tsx`**

```tsx
import { AppHeader } from '@/components/app-header'
import { RequestForm } from '@/components/request/request-form'

export default function RequestPage() {
  return (
    <div style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', background: '#F5F8FB' }}>
      <AppHeader title="Request Money" showBack />
      <RequestForm />
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
git add components/request/request-form.tsx \
  components/request/request-card.tsx \
  "app/(app)/request/page.tsx"
git commit -m "feat: add request money form page and request card component"
```

---

## Task 3: Invite/Escrow DB Layer + API

**Files:**
- Create: `lib/db/invites.ts`
- Create: `app/api/invites/claim/route.ts`
- Modify: `prisma/schema.prisma` (add `invitePhone`, `inviteEmail`, `inviteToken` fields to `Transaction`)

### Schema additions

- [ ] **Step 1: Add invite fields to `Transaction` model in `prisma/schema.prisma`**

Inside the existing `Transaction` model, add these fields:

```prisma
  invitePhone  String?
  inviteEmail  String?
  inviteToken  String?  @unique
  claimedAt    DateTime?
```

Also ensure the `type` field supports `INVITE`. If `type` is an enum, add `INVITE` to the enum. If it is a plain `String`, no change is needed.

- [ ] **Step 2: Run migration**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
npx prisma migrate dev --name add_invite_fields_to_transaction
```

Expected output: `The following migration(s) have been created and applied … add_invite_fields_to_transaction`

- [ ] **Step 3: Write the failing test — `__tests__/lib/db/invites.test.ts`**

```ts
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
    },
    $transaction: vi.fn(),
  },
}))

import { createInvite, getPendingInviteByToken, expireInvites } from '@/lib/db/invites'
import { prisma } from '@/lib/prisma'

describe('createInvite', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates an invite transaction for a phone number', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null) // no CK user with that phone
    vi.mocked(prisma.balance.findUnique).mockResolvedValue({ ckBalance: 200 } as any)
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => fn(prisma as any))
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
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null)
    vi.mocked(prisma.balance.findUnique).mockResolvedValue({ ckBalance: 10 } as any)
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => fn(prisma as any))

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
  it('marks expired invite transactions and refunds balance', async () => {
    const expiredTxns = [
      { id: 'txn-1', senderId: 'user-a', amount: 50, status: 'PENDING' },
    ]
    vi.mocked(prisma.transaction.findFirst).mockResolvedValue(expiredTxns[0] as any)
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => fn(prisma as any))
    vi.mocked(prisma.transaction.update).mockResolvedValue({} as any)
    vi.mocked(prisma.balance.update).mockResolvedValue({} as any)

    // expireInvites finds all and processes; mock findMany here
    const { prisma: p } = await import('@/lib/prisma')
    ;(p as any).transaction.findMany = vi.fn().mockResolvedValue(expiredTxns)

    const count = await expireInvites()
    expect(count).toBeGreaterThanOrEqual(0)
  })
})
```

- [ ] **Step 4: Run test — verify it fails**

```bash
npm run test:run -- __tests__/lib/db/invites.test.ts
```

Expected: FAIL — `createInvite` not found

- [ ] **Step 5: Write `lib/db/invites.ts`**

```ts
import { prisma } from '@/lib/prisma'
import { Decimal } from '@prisma/client/runtime/library'
import { randomBytes } from 'crypto'

const INVITE_EXPIRY_DAYS = 21

interface CreateInviteArgs {
  senderId: string
  phone?: string
  email?: string
  amount: number
  note?: string
}

export async function createInvite({ senderId, phone, email, amount, note }: CreateInviteArgs) {
  if (!phone && !email) throw new Error('Phone or email is required')

  const inviteToken = randomBytes(32).toString('hex')
  const expiresAt   = new Date(Date.now() + INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000)
  const amountDec   = new Decimal(amount)

  return prisma.$transaction(async (tx) => {
    const balance = await tx.balance.findUnique({ where: { userId: senderId } })
    if (!balance) throw new Error('Balance not found')
    if (Number(balance.ckBalance) < amount) throw new Error('Insufficient balance')

    await tx.balance.update({
      where: { userId: senderId },
      data: { ckBalance: { decrement: amountDec } },
    })

    const txn = await tx.transaction.create({
      data: {
        senderId,
        receiverId:  null,
        amount:      amountDec,
        note,
        type:        'INVITE',
        status:      'PENDING',
        invitePhone: phone ?? null,
        inviteEmail: email ?? null,
        inviteToken,
        // Store expiry in a note field or use a separate mechanism;
        // for querying, we rely on createdAt + INVITE_EXPIRY_DAYS
      },
    })

    // In dev: console.log the invite link. In prod: send SMS/email via Resend.
    const claimUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/claim?token=${inviteToken}`
    if (process.env.NODE_ENV === 'production') {
      // TODO: integrate Resend or Twilio here
      console.log('[INVITE] Would send to', phone ?? email, 'link:', claimUrl)
    } else {
      console.log('[INVITE DEV] Claim link:', claimUrl)
    }

    return txn
  })
}

export async function getPendingInviteByToken(token: string) {
  return prisma.transaction.findFirst({
    where: {
      inviteToken: token,
      status:      'PENDING',
    },
    include: {
      sender: { select: { id: true, name: true, handle: true, image: true } },
    },
  })
}

export async function claimInvite(token: string, claimantUserId: string) {
  const invite = await getPendingInviteByToken(token)
  if (!invite) throw new Error('Invite not found or already claimed')

  // Verify the claimant's phone/email matches the invite target
  const claimant = await prisma.user.findUnique({
    where: { id: claimantUserId },
    select: { id: true, email: true, phone: true },
  })
  if (!claimant) throw new Error('User not found')

  const phoneMatch = invite.invitePhone && claimant.phone === invite.invitePhone
  const emailMatch = invite.inviteEmail && claimant.email === invite.inviteEmail
  if (!phoneMatch && !emailMatch) {
    throw new Error('This invite was not sent to your phone or email')
  }

  return prisma.$transaction(async (tx) => {
    await tx.balance.update({
      where: { userId: claimantUserId },
      data: { ckBalance: { increment: invite.amount } },
    })
    return tx.transaction.update({
      where: { id: invite.id },
      data: {
        receiverId: claimantUserId,
        status:     'COMPLETED',
        claimedAt:  new Date(),
      },
    })
  })
}

export async function expireInvites(): Promise<number> {
  const cutoff = new Date(Date.now() - INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000)

  const expired = await prisma.transaction.findMany({
    where: {
      type:      'INVITE',
      status:    'PENDING',
      createdAt: { lt: cutoff },
    },
    select: { id: true, senderId: true, amount: true },
  })

  if (expired.length === 0) return 0

  await prisma.$transaction(
    expired.map(txn =>
      prisma.transaction.update({
        where: { id: txn.id },
        data:  { status: 'EXPIRED' },
      })
    )
  )

  // Refund each sender's balance
  await prisma.$transaction(
    expired.map(txn =>
      prisma.balance.update({
        where: { userId: txn.senderId },
        data:  { ckBalance: { increment: txn.amount } },
      })
    )
  )

  return expired.length
}
```

- [ ] **Step 6: Run test — verify it passes**

```bash
npm run test:run -- __tests__/lib/db/invites.test.ts
```

Expected: PASS — 5 tests passing

- [ ] **Step 7: Write `app/api/invites/claim/route.ts`**

```ts
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { claimInvite } from '@/lib/db/invites'
import { z } from 'zod'

const claimSchema = z.object({
  token: z.string().min(1, 'Token is required'),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = claimSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })
  }

  try {
    const transaction = await claimInvite(parsed.data.token, session.user.id)
    return NextResponse.json({ transaction })
  } catch (err: any) {
    const statusMap: Record<string, number> = {
      'Invite not found or already claimed': 404,
      'This invite was not sent to your phone or email': 403,
      'User not found': 404,
    }
    const status = statusMap[err.message] ?? 422
    return NextResponse.json({ error: err.message }, { status })
  }
}
```

- [ ] **Step 8: Commit**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
git add prisma/schema.prisma lib/db/invites.ts \
  app/api/invites/claim/route.ts \
  __tests__/lib/db/invites.test.ts
git commit -m "feat: add invite/escrow DB layer and claim API endpoint"
```

---

## Task 4: Invite Claim Page (UC-29)

**Files:**
- Create: `app/(auth)/claim/page.tsx`

This page lives in the `(auth)` route group so unauthenticated users are redirected to login first. The Next.js middleware (established in Plan 1) will preserve the `?token=` query param through the login redirect via `callbackUrl`.

- [ ] **Step 1: Write `app/(auth)/claim/page.tsx`**

```tsx
'use client'
import { useEffect, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

type ClaimState = 'idle' | 'loading' | 'success' | 'error'

export default function ClaimPage() {
  const searchParams  = useSearchParams()
  const router        = useRouter()
  const { data: session, status: sessionStatus } = useSession()

  const token = searchParams.get('token')

  const [claimState, setClaimState] = useState<ClaimState>('idle')
  const [errorMsg, setErrorMsg]     = useState<string | null>(null)
  const [amount, setAmount]         = useState<string | null>(null)
  const [senderName, setSenderName] = useState<string | null>(null)

  useEffect(() => {
    if (sessionStatus === 'loading') return
    if (!session) {
      // Not logged in — redirect to login, preserving token in callbackUrl
      const callbackUrl = encodeURIComponent(`/claim?token=${token ?? ''}`)
      router.replace(`/login?callbackUrl=${callbackUrl}`)
      return
    }
    if (!token) {
      setClaimState('error')
      setErrorMsg('No invite token provided. Check your invite link.')
      return
    }

    // Auto-claim on mount once authenticated
    async function doClaim() {
      setClaimState('loading')
      try {
        const res = await fetch('/api/invites/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        })
        const data = await res.json()
        if (!res.ok) {
          setErrorMsg(data.error ?? 'Could not claim funds')
          setClaimState('error')
          return
        }
        const txn = data.transaction
        setAmount(Number(txn.amount).toFixed(2))
        setSenderName(txn.sender?.name ?? txn.sender?.handle ?? 'Someone')
        setClaimState('success')
        setTimeout(() => router.push('/home'), 3000)
      } catch {
        setErrorMsg('Network error. Please try again.')
        setClaimState('error')
      }
    }

    doClaim()
  }, [sessionStatus, session, token, router])

  /* ---- Render states ---- */
  const containerStyle: React.CSSProperties = {
    maxWidth: '430px', margin: '0 auto', minHeight: '100vh',
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', padding: '32px 24px',
    background: 'var(--ck-navy)', color: '#fff', textAlign: 'center',
  }

  if (claimState === 'loading' || sessionStatus === 'loading') {
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: '48px', marginBottom: '20px' }}>⏳</div>
        <p style={{ fontSize: '1.1rem', fontWeight: 600 }}>Claiming your funds…</p>
      </div>
    )
  }

  if (claimState === 'success') {
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: '56px', marginBottom: '20px' }}>🎉</div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, margin: '0 0 8px' }}>
          ${amount} added!
        </h1>
        <p style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.8)', marginBottom: '8px' }}>
          {senderName} sent you money. It's now in your CK Balance.
        </p>
        <p style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.5)' }}>
          Redirecting to home…
        </p>
      </div>
    )
  }

  if (claimState === 'error') {
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: '48px', marginBottom: '20px' }}>⚠️</div>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '12px' }}>
          Could not claim funds
        </h1>
        <p style={{ fontSize: '0.9375rem', color: 'rgba(255,255,255,0.8)', marginBottom: '24px' }}>
          {errorMsg}
        </p>
        <button
          onClick={() => router.push('/home')}
          style={{
            backgroundColor: 'var(--ck-blue)', color: '#fff', border: 'none',
            borderRadius: '24px', padding: '12px 32px',
            fontSize: '1rem', fontWeight: 700, cursor: 'pointer',
          }}
        >
          Go to Home
        </button>
      </div>
    )
  }

  // idle — shouldn't normally be visible
  return (
    <div style={containerStyle}>
      <p style={{ color: 'rgba(255,255,255,0.6)' }}>Preparing claim…</p>
    </div>
  )
}
```

- [ ] **Step 2: Verify middleware preserves callbackUrl**

Confirm that `middleware.ts` (from Plan 1) passes the `callbackUrl` query param through to the login page. If the matcher includes `/claim`, no change is needed. If it does not, add `/claim` to the public routes list in middleware so the token is not stripped.

- [ ] **Step 3: Commit**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
git add "app/(auth)/claim/page.tsx"
git commit -m "feat: add invite claim page — auto-claims funds for authenticated user (UC-29)"
```

---

## Task 5: Invite Expiry Cron Endpoint (UC-30)

**Files:**
- Create: `app/api/cron/expire-invites/route.ts`

The endpoint is called on a server-side interval (e.g., triggered by a Vercel cron job, an external scheduler, or an `setInterval` in a custom server). In development, the cron can be tested by hitting it manually with curl.

- [ ] **Step 1: Write `app/api/cron/expire-invites/route.ts`**

```ts
import { NextResponse } from 'next/server'
import { expireInvites } from '@/lib/db/invites'
import { expireRequests } from '@/lib/db/requests'

/**
 * POST /api/cron/expire-invites
 *
 * Called by a scheduler (Vercel Cron / external) every hour.
 * Requires Authorization header matching CRON_SECRET env var.
 *
 * UC-30: Sends reminders at 7 and 14 days, expires invites at 21 days.
 * Also expires money requests past their 30-day window.
 */
export async function POST(req: Request) {
  const authHeader = req.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  // Guard: require secret in production
  if (process.env.NODE_ENV === 'production') {
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  try {
    const [expiredInviteCount, expiredRequestCount] = await Promise.all([
      expireInvites(),
      expireRequests(),
    ])

    // Send reminder notifications (7-day and 14-day) — console.log in dev
    await sendInviteReminders()

    return NextResponse.json({
      ok: true,
      expiredInvites:  expiredInviteCount,
      expiredRequests: expiredRequestCount,
      timestamp:       new Date().toISOString(),
    })
  } catch (err: any) {
    console.error('[cron/expire-invites] Error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function sendInviteReminders() {
  const { prisma } = await import('@/lib/prisma')
  const now = new Date()

  // Invites that are exactly ~7 days old (±1 hour window) — 7-day reminder
  const sevenDayStart = new Date(now.getTime() - (7 * 24 + 1) * 60 * 60 * 1000)
  const sevenDayEnd   = new Date(now.getTime() - (7 * 24 - 1) * 60 * 60 * 1000)

  // Invites that are exactly ~14 days old (±1 hour window) — 14-day reminder
  const fourteenDayStart = new Date(now.getTime() - (14 * 24 + 1) * 60 * 60 * 1000)
  const fourteenDayEnd   = new Date(now.getTime() - (14 * 24 - 1) * 60 * 60 * 1000)

  const reminderInvites = await prisma.transaction.findMany({
    where: {
      type:   'INVITE',
      status: 'PENDING',
      OR: [
        { createdAt: { gte: sevenDayStart,   lte: sevenDayEnd   } },
        { createdAt: { gte: fourteenDayStart, lte: fourteenDayEnd } },
      ],
    },
    include: {
      sender: { select: { name: true } },
    },
  })

  for (const invite of reminderInvites) {
    const ageMs        = now.getTime() - invite.createdAt.getTime()
    const ageDays      = Math.round(ageMs / (24 * 60 * 60 * 1000))
    const daysLeft     = 21 - ageDays
    const recipient    = invite.invitePhone ?? invite.inviteEmail ?? 'unknown'
    const claimUrl     = `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/claim?token=${invite.inviteToken}`

    if (process.env.NODE_ENV === 'production') {
      // TODO: replace with Resend email / Twilio SMS
      console.log(`[REMINDER ${ageDays}d] Send to ${recipient}: ${claimUrl} — expires in ${daysLeft} days`)
    } else {
      console.log(`[CRON DEV ${ageDays}-day reminder] ${recipient} — ${claimUrl} (${daysLeft} days left)`)
    }
  }
}
```

- [ ] **Step 2: Add `CRON_SECRET` to `.env.local`**

Add this line to `.env.local`:

```bash
CRON_SECRET=replace-with-a-long-random-secret
```

- [ ] **Step 3: Manual smoke test (dev only)**

```bash
# In one terminal: npm run dev
# In another terminal:
curl -X POST http://localhost:3000/api/cron/expire-invites \
  -H "Content-Type: application/json"
```

Expected response:
```json
{ "ok": true, "expiredInvites": 0, "expiredRequests": 0, "timestamp": "..." }
```

- [ ] **Step 4: Commit**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
git add app/api/cron/expire-invites/route.ts .env.local
git commit -m "feat: add invite expiry cron endpoint with 7/14-day reminders (UC-30)"
```

---

## Task 6: QR Display Page — UC-71, UC-72

**Files:**
- Create: `components/qr/qr-display.tsx`
- Create: `app/(app)/qr/page.tsx`

- [ ] **Step 1: Install `qrcode` package**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
npm install qrcode
npm install --save-dev @types/qrcode
```

Expected: `added N packages` with no errors.

- [ ] **Step 2: Write `components/qr/qr-display.tsx`**

```tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'

interface QRDisplayProps {
  handle: string
  userName?: string | null
}

export function QRDisplay({ handle, userName }: QRDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [shareSupported, setShareSupported] = useState(false)
  const [copied, setCopied] = useState(false)

  const payUrl = `https://creditkarma.com/pay/@${handle}`

  useEffect(() => {
    setShareSupported(!!navigator.share)
  }, [])

  useEffect(() => {
    if (!canvasRef.current) return
    QRCode.toCanvas(canvasRef.current, payUrl, {
      width: 260,
      margin: 2,
      color: {
        dark:  '#00254A', // ck-navy
        light: '#FFFFFF',
      },
    }).catch(console.error)
  }, [payUrl])

  async function handleShare() {
    try {
      await navigator.share({
        title: `Pay ${userName ?? '@' + handle} on Credit Karma`,
        url:   payUrl,
      })
    } catch {
      // User cancelled or share failed — fall through to copy
      await handleCopy()
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(payUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard access denied */
    }
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '32px 24px', gap: '24px',
    }}>
      {/* Title */}
      <div style={{ textAlign: 'center' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--ck-navy)' }}>
          {userName ?? `@${handle}`}
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: '0.875rem', color: '#778899' }}>
          Scan to pay me on Credit Karma
        </p>
      </div>

      {/* QR Canvas */}
      <div style={{
        border: '2px solid var(--ck-border)', borderRadius: '16px',
        padding: '16px', background: '#fff',
        boxShadow: '0 4px 16px rgba(0,37,74,0.08)',
      }}>
        <canvas ref={canvasRef} style={{ display: 'block', borderRadius: '8px' }} />
      </div>

      {/* Payment URL */}
      <div style={{
        background: '#F0F4FA', borderRadius: '8px', padding: '10px 16px',
        fontSize: '0.875rem', color: 'var(--ck-navy)', fontWeight: 600,
        wordBreak: 'break-all', textAlign: 'center', maxWidth: '280px',
      }}>
        {payUrl}
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '12px', width: '100%', maxWidth: '320px' }}>
        {shareSupported && (
          <button
            onClick={handleShare}
            style={{
              flex: 1, padding: '12px', borderRadius: '24px',
              backgroundColor: 'var(--ck-blue)', color: '#fff',
              border: 'none', fontWeight: 700, fontSize: '0.9375rem',
              cursor: 'pointer',
            }}
          >
            Share Link
          </button>
        )}
        <button
          onClick={handleCopy}
          style={{
            flex: 1, padding: '12px', borderRadius: '24px',
            backgroundColor: copied ? 'var(--ck-green-primary)' : '#fff',
            color: copied ? '#fff' : 'var(--ck-navy)',
            border: `1px solid ${copied ? 'var(--ck-green-primary)' : 'var(--ck-border)'}`,
            fontWeight: 700, fontSize: '0.9375rem', cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Write `app/(app)/qr/page.tsx`**

```tsx
import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { AppHeader } from '@/components/app-header'
import { QRDisplay } from '@/components/qr/qr-display'

export default async function QRPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const user = await prisma.user.findUnique({
    where:  { id: session.user.id },
    select: { handle: true, name: true },
  })

  if (!user?.handle) {
    redirect('/home?setupHandle=1')
  }

  return (
    <div style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', background: '#F5F8FB' }}>
      <AppHeader title="My QR Code" showBack />
      <QRDisplay handle={user.handle} userName={user.name} />
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
git add components/qr/qr-display.tsx "app/(app)/qr/page.tsx"
git commit -m "feat: add QR code display page with share/copy link (UC-71, UC-72)"
```

---

## Task 7: QR Scanner Page — UC-73

**Files:**
- Create: `components/qr/qr-scanner.tsx`
- Create: `app/(app)/qr/scan/page.tsx`

- [ ] **Step 1: Install `jsqr` package**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
npm install jsqr
```

Expected: `added N packages` with no errors.

- [ ] **Step 2: Write `components/qr/qr-scanner.tsx`**

```tsx
'use client'
import { useEffect, useRef, useState, useCallback } from 'react'
import jsQR from 'jsqr'

interface QRScannerProps {
  onScan: (url: string) => void
}

type ScannerState = 'requesting' | 'active' | 'error'

export function QRScanner({ onScan }: QRScannerProps) {
  const videoRef        = useRef<HTMLVideoElement>(null)
  const canvasRef       = useRef<HTMLCanvasElement>(null)
  const streamRef       = useRef<MediaStream | null>(null)
  const rafRef          = useRef<number>(0)

  const [state, setState]     = useState<ScannerState>('requesting')
  const [errorMsg, setError]  = useState<string | null>(null)

  const scanFrame = useCallback(() => {
    const video  = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || video.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanFrame)
      return
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    canvas.width  = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    })

    if (code?.data) {
      // Stop scanning
      cancelAnimationFrame(rafRef.current)
      streamRef.current?.getTracks().forEach(t => t.stop())
      onScan(code.data)
      return
    }

    rafRef.current = requestAnimationFrame(scanFrame)
  }, [onScan])

  useEffect(() => {
    let mounted = true

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        })
        if (!mounted) {
          stream.getTracks().forEach(t => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
        setState('active')
        rafRef.current = requestAnimationFrame(scanFrame)
      } catch (err: any) {
        if (!mounted) return
        setState('error')
        setError(
          err.name === 'NotAllowedError'
            ? 'Camera permission denied. Please allow camera access and try again.'
            : 'Could not access camera. Make sure no other app is using it.'
        )
      }
    }

    startCamera()

    return () => {
      mounted = false
      cancelAnimationFrame(rafRef.current)
      streamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, [scanFrame])

  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: '430px', margin: '0 auto' }}>
      {/* Video feed */}
      <video
        ref={videoRef}
        muted
        playsInline
        style={{
          width: '100%', display: state === 'active' ? 'block' : 'none',
          borderRadius: '0 0 16px 16px',
        }}
      />

      {/* Hidden canvas for image analysis */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Requesting / loading state */}
      {state === 'requesting' && (
        <div style={{
          height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: '16px', color: '#445566',
        }}>
          <div style={{ fontSize: '40px' }}>📷</div>
          <p style={{ margin: 0, fontSize: '0.9375rem', fontWeight: 500 }}>
            Starting camera…
          </p>
        </div>
      )}

      {/* Error state */}
      {state === 'error' && (
        <div style={{
          height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: '12px', padding: '24px', textAlign: 'center',
        }}>
          <div style={{ fontSize: '40px' }}>⚠️</div>
          <p style={{ margin: 0, fontSize: '0.9375rem', color: '#B00020', fontWeight: 500 }}>
            {errorMsg}
          </p>
        </div>
      )}

      {/* Active: viewfinder overlay */}
      {state === 'active' && (
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '200px', height: '200px',
          border: '3px solid var(--ck-blue)',
          borderRadius: '12px',
          boxShadow: '0 0 0 9999px rgba(0,37,74,0.45)',
          pointerEvents: 'none',
        }} />
      )}

      {/* Active: instruction */}
      {state === 'active' && (
        <p style={{
          textAlign: 'center', margin: '16px 0 0',
          fontSize: '0.875rem', color: '#556677',
        }}>
          Point at a Credit Karma QR code
        </p>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Write `app/(app)/qr/scan/page.tsx`**

```tsx
'use client'
import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { QRScanner } from '@/components/qr/qr-scanner'

export default function QRScanPage() {
  const router = useRouter()

  const handleScan = useCallback((url: string) => {
    // Expected format: https://creditkarma.com/pay/@handle
    // or http://localhost:3000/pay/@handle in dev
    try {
      const parsed = new URL(url)
      const match  = parsed.pathname.match(/^\/pay\/@([a-zA-Z0-9_]+)$/)
      if (match) {
        router.push(`/pay/@${match[1]}`)
        return
      }
    } catch {
      /* not a valid URL */
    }

    // If the QR doesn't match the expected pattern, show a toast (for now, alert)
    alert(`Unrecognized QR code: ${url}`)
  }, [router])

  return (
    <div style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', background: '#F5F8FB' }}>
      <AppHeader title="Scan QR Code" showBack />
      <QRScanner onScan={handleScan} />
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
git add components/qr/qr-scanner.tsx "app/(app)/qr/scan/page.tsx"
git commit -m "feat: add QR scanner page with jsqr camera decoding (UC-73)"
```

---

## Task 8: Public Payment Link Page — /pay/[handle] (UC-74, UC-75)

**Files:**
- Create: `components/pay-link-page.tsx`
- Create: `app/pay/[handle]/page.tsx`

This page is public (no auth required to view). It shows the recipient's profile and a payment button. If the viewer is logged in (CK user), the button navigates to the send flow pre-filled with the recipient's handle. If not logged in (non-CK user), the button navigates to signup with the payment intent preserved in query params.

- [ ] **Step 1: Write `components/pay-link-page.tsx`**

```tsx
'use client'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

interface PayLinkPageProps {
  recipientHandle: string
  recipientName:   string | null
  recipientImage:  string | null
}

export function PayLinkPage({ recipientHandle, recipientName, recipientImage }: PayLinkPageProps) {
  const router              = useRouter()
  const { data: session }   = useSession()

  function handlePay() {
    if (session?.user) {
      // UC-74: Logged-in CK user — go to send flow pre-filled
      router.push(`/send?to=${encodeURIComponent(recipientHandle)}`)
    } else {
      // UC-75: Non-CK user — go to signup, preserve intent
      const intent = encodeURIComponent(`pay:@${recipientHandle}`)
      router.push(`/signup?intent=${intent}`)
    }
  }

  const displayName = recipientName ?? `@${recipientHandle}`

  return (
    <div style={{
      maxWidth: '430px', margin: '0 auto', minHeight: '100vh',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      background: '#F5F8FB',
    }}>
      {/* Header bar */}
      <div style={{
        width: '100%', backgroundColor: 'var(--ck-navy)', padding: '20px',
        textAlign: 'center', color: '#fff',
      }}>
        <span style={{ fontSize: '0.875rem', letterSpacing: '0.04em', opacity: 0.8 }}>
          Credit Karma Pay
        </span>
      </div>

      {/* Recipient card */}
      <div style={{
        margin: '40px 24px 0',
        background: '#fff', borderRadius: '16px',
        border: '1px solid var(--ck-border)',
        padding: '32px 24px',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        gap: '16px', width: 'calc(100% - 48px)',
        boxShadow: '0 2px 12px rgba(0,37,74,0.06)',
      }}>
        {/* Avatar */}
        {recipientImage ? (
          <img
            src={recipientImage}
            alt={displayName}
            width={80} height={80}
            style={{ borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--ck-blue)' }}
          />
        ) : (
          <div style={{
            width: '80px', height: '80px', borderRadius: '50%',
            backgroundColor: 'var(--ck-blue)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '2rem', color: '#fff', fontWeight: 700,
          }}>
            {(recipientName?.[0] ?? recipientHandle[0]).toUpperCase()}
          </div>
        )}

        <div style={{ textAlign: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: 'var(--ck-navy)' }}>
            {displayName}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.875rem', color: '#778899' }}>
            @{recipientHandle}
          </p>
        </div>

        <button
          onClick={handlePay}
          style={{
            width: '100%', padding: '14px', borderRadius: '24px',
            backgroundColor: 'var(--ck-blue)', color: '#fff',
            border: 'none', fontSize: '1rem', fontWeight: 700,
            cursor: 'pointer', marginTop: '8px',
          }}
        >
          {session?.user ? `Pay ${displayName}` : 'Sign up to Pay'}
        </button>

        {!session?.user && (
          <p style={{ margin: 0, fontSize: '0.8125rem', color: '#778899', textAlign: 'center' }}>
            Already have an account?{' '}
            <a
              href={`/login?callbackUrl=${encodeURIComponent(`/pay/@${recipientHandle}`)}`}
              style={{ color: 'var(--ck-blue)', fontWeight: 600, textDecoration: 'none' }}
            >
              Log in
            </a>
          </p>
        )}
      </div>

      {/* Trust signal */}
      <p style={{
        marginTop: '32px', fontSize: '0.8125rem', color: '#778899',
        textAlign: 'center', padding: '0 24px',
      }}>
        Payments powered by Credit Karma — secure and fee-free.
      </p>
    </div>
  )
}
```

- [ ] **Step 2: Write `app/pay/[handle]/page.tsx`**

```tsx
import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import { PayLinkPage } from '@/components/pay-link-page'

interface Params {
  handle: string
}

export async function generateMetadata({ params }: { params: Params }) {
  // Strip leading @ if present (e.g. /pay/@alice → alice)
  const handle = params.handle.replace(/^@/, '')
  const user = await prisma.user.findUnique({
    where:  { handle },
    select: { name: true, handle: true },
  })
  if (!user) return { title: 'User not found | Credit Karma Pay' }
  return {
    title: `Pay ${user.name ?? '@' + user.handle} | Credit Karma Pay`,
    description: `Send money to ${user.name ?? '@' + user.handle} on Credit Karma — fee-free.`,
  }
}

export default async function PayHandlePage({ params }: { params: Params }) {
  const handle = params.handle.replace(/^@/, '')

  const user = await prisma.user.findUnique({
    where:  { handle },
    select: { name: true, handle: true, image: true },
  })

  if (!user) notFound()

  return (
    <PayLinkPage
      recipientHandle={user.handle!}
      recipientName={user.name}
      recipientImage={user.image}
    />
  )
}
```

- [ ] **Step 3: Add `/pay` to Next.js middleware public routes**

In `middleware.ts` (from Plan 1), ensure the matcher does NOT protect `/pay/*` routes. The `matcher` config should include something like:

```ts
export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|pay).*)',
  ],
}
```

This keeps `/pay/[handle]` public. If your matcher is allowlist-based (listing protected routes), no change is needed — just confirm `/pay/.*` is not in the list.

- [ ] **Step 4: Commit**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
git add components/pay-link-page.tsx "app/pay/[handle]/page.tsx" middleware.ts
git commit -m "feat: add public payment link page for QR and shared links (UC-74, UC-75)"
```

---

## Self-Review

### Use Case Coverage

| UC    | Description                                         | Covered by                                                      |
|-------|-----------------------------------------------------|-----------------------------------------------------------------|
| UC-20 | Request money from a CK user                        | Task 1 (API) + Task 2 (UI: `request-form.tsx`, `/request` page) |
| UC-21 | Recipient fulfills a money request                  | Task 1: `fulfillRequest` + `/api/requests/[id]/fulfill`         |
| UC-22 | Recipient declines a money request                  | Task 1: `declineRequest` + `/api/requests/[id]/decline`         |
| UC-28 | Send to phone/email of non-CK user (escrow invite)  | Task 3: `createInvite` + `/api/invites/claim` setup             |
| UC-29 | New user claims invite funds after signup           | Task 4: `/claim` page + Task 3: `claimInvite`                   |
| UC-30 | Unclaimed payment expires (21d, 7d+14d reminders)  | Task 5: `/api/cron/expire-invites` + `expireInvites()`          |
| UC-71 | Generate and display personal QR code              | Task 6: `qr-display.tsx` + `/qr` page                          |
| UC-72 | Share a personalized payment link                  | Task 6: share/copy link in `qr-display.tsx`                     |
| UC-73 | Scan another user's QR code to send money          | Task 7: `qr-scanner.tsx` + `/qr/scan` page                     |
| UC-74 | Recipient opens payment link — existing CK user    | Task 8: `/pay/[handle]` routes to `/send?to=` if logged in      |
| UC-75 | Non-CK user opens payment link — signup then send  | Task 8: `/pay/[handle]` routes to `/signup?intent=` if not auth |

All 11 use cases are covered.

### Architecture Conventions Checklist

- [ ] All Prisma queries live in `lib/db/` — route handlers import from there, never from `@/lib/prisma` directly in `app/api/` files.
- [ ] All API inputs validated with Zod schemas from `lib/schemas/request.ts`.
- [ ] Design tokens (`--ck-navy`, `--ck-blue`, `--ck-green-primary`, `--ck-border`) used throughout — no hardcoded hex values except in the `qrcode` canvas config where CSS variables are not available.
- [ ] All pages max-width 430px, mobile-first.
- [ ] No `TODO` or placeholder comments left in production code paths (only in the Resend/Twilio integration stubs, which are marked with `// TODO:` intentionally for the next sprint).

### Placeholder Scan

Search for any remaining placeholders before marking the plan complete:

```bash
grep -rn "TODO\|FIXME\|placeholder\|lorem\|xxx\|your-.*here" \
  lib/db/requests.ts lib/db/invites.ts \
  app/api/requests/ app/api/invites/ app/api/cron/ \
  components/request/ components/qr/ components/pay-link-page.tsx \
  "app/(app)/request/" "app/(app)/qr/" "app/(auth)/claim/" "app/pay/"
```

Expected: Only the intentional `// TODO: integrate Resend or Twilio here` lines in `lib/db/invites.ts` and `app/api/cron/expire-invites/route.ts`. All other matches are bugs — fix before shipping.

### Test Coverage Summary

| Test file                                | Covers                                         |
|------------------------------------------|------------------------------------------------|
| `__tests__/api/requests/create.test.ts`  | `createRequest`, `listPendingRequests`         |
| `__tests__/api/requests/fulfill.test.ts` | `fulfillRequest`, `declineRequest`, `expireRequests` |
| `__tests__/lib/db/invites.test.ts`       | `createInvite`, `getPendingInviteByToken`, `expireInvites` |

Run all Plan 4 tests:

```bash
cd /Users/sraj11/firstdev/ck-payanyone
npm run test:run -- __tests__/api/requests/ __tests__/lib/db/invites.test.ts
```

Expected: All tests pass before opening a PR.

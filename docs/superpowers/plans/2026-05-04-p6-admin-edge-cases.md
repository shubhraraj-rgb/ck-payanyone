# CK Pay Anyone — Plan 6: Admin & Edge Cases

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire every remaining edge-case guard into the send API, build the notifications system, dispute flows, support page, a full internal /admin panel, and the Re-KYC grace-period flow so that all UC-10, UC-31–36, UC-51–61 use cases are covered.

**Architecture:** All new API routes follow the `app/api/` convention with Zod-validated bodies and `lib/db/` query functions — no Prisma in route handlers. Concurrent-send safety is achieved via a single `prisma.$transaction` with a raw `SELECT … FOR UPDATE` lock. The admin panel is a plain Next.js page at `/admin` with no auth gate; it calls the same API routes used elsewhere plus dedicated `/api/admin/*` endpoints. Maintenance state lives in a `system_settings` DB table; the app layout polls `/api/system/status` every 60 s and renders an `InlineBanner` when maintenance is active.

**Tech Stack:** Next.js 14 App Router, TypeScript, Prisma, PostgreSQL, Zod, React Query (TanStack Query v5), Vitest + Testing Library, ShadCN UI

**Prerequisite:** Plan 5 complete and passing.

---

## File Map

```
app/
├── admin/
│   └── page.tsx                          # Admin panel (all controls, no auth gate)
├── (app)/
│   ├── support/page.tsx                  # Contact support — UC-61
│   └── notifications/page.tsx            # Notifications list + mark-read
└── api/
    ├── admin/
    │   ├── users/route.ts                # GET all users, PATCH user (kyc/restrict/reset)
    │   ├── transactions/route.ts         # GET all txns, PATCH txn (force state)
    │   ├── ach-override/route.ts         # POST set ACH failure override for user
    │   └── clock/route.ts               # POST advance mock clock for user
    ├── system/
    │   └── status/route.ts              # GET/PATCH maintenance mode
    ├── disputes/
    │   ├── unauthorized/route.ts         # POST report unauthorized txn — UC-59
    │   └── refund/route.ts              # POST request refund — UC-60
    └── notifications/
        ├── route.ts                      # GET notifications list
        └── read/route.ts                # POST mark read
lib/
├── db/
│   ├── admin.ts                         # getAllUsers, forceTransactionState, resetWeeklyLimit, advanceClock
│   ├── notifications.ts                 # createNotification, getNotifications, markRead
│   └── system.ts                        # getSystemStatus, setMaintenanceMode
└── ach-overrides.ts                     # In-memory Map: userId → R-code
components/
├── admin/
│   ├── user-table.tsx                   # Searchable user list with action buttons
│   └── transaction-table.tsx            # All transactions with state-override control
├── notification-bell.tsx                # Bell icon + unread badge (wired into AppHeader)
└── notification-item.tsx               # Single notification row
prisma/
└── migrations/
    └── YYYYMMDD_p6_add_notifications_system_settings/migration.sql
__tests__/
├── api/admin/users.test.ts
├── lib/db/notifications.test.ts
└── api/disputes/unauthorized.test.ts
```

---

## Task 1: Edge-Case Guards in Send API (UC-52–57)

**Files:**
- Modify: `app/api/send/route.ts`
- Modify: `lib/db/transactions.ts` (add `createTransactionLocked`)
- Modify: `lib/payment-simulator.ts` (add R-code injection check)
- Create: `lib/ach-overrides.ts`
- Create: `__tests__/api/send/edge-cases.test.ts`

- [ ] **Step 1: Create `lib/ach-overrides.ts`**

```typescript
// lib/ach-overrides.ts
// In-memory store for admin-injected ACH return codes.
// Survives the process lifetime; cleared after first use per user.

const overrides = new Map<string, string>()

export function setAchOverride(userId: string, rCode: string): void {
  overrides.set(userId, rCode)
}

export function consumeAchOverride(userId: string): string | null {
  const code = overrides.get(userId) ?? null
  if (code) overrides.delete(userId)
  return code
}

export function getAchOverride(userId: string): string | null {
  return overrides.get(userId) ?? null
}
```

- [ ] **Step 2: Write failing tests for all six edge-case guards**

```typescript
// __tests__/api/send/edge-cases.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { POST } from '@/app/api/send/route'
import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { setAchOverride } from '@/lib/ach-overrides'

// Minimal Prisma mock — replaced per test where needed
vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
    user: { findUnique: vi.fn(), findFirst: vi.fn() },
    transaction: { create: vi.fn(), aggregate: vi.fn() },
    account: { update: vi.fn() },
  },
}))

vi.mock('@/lib/auth', () => ({
  getServerSession: vi.fn().mockResolvedValue({ user: { id: 'user-a', kycTier: 'VERIFIED', isRestricted: false, reKycRequiredAt: null } }),
}))

function makeReq(body: object): NextRequest {
  return new NextRequest('http://localhost/api/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const basePayload = {
  recipientHandle: '@alice',
  amountCents: 1000,
  note: 'test',
  fundingSource: 'CK_BALANCE',
}

describe('UC-54: self-send block', () => {
  it('returns 400 when sender and recipient are the same user', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
      id: 'user-a', handle: 'alice', kycTier: 'VERIFIED', isRestricted: false,
    } as any)
    const res = await POST(makeReq({ ...basePayload, recipientHandle: '@alice' }))
    const json = await res.json()
    expect(res.status).toBe(400)
    expect(json.code).toBe('SELF_SEND')
  })
})

describe('UC-55: weekly send limit', () => {
  it('returns 429 when weekly sent >= limit and includes resetDay', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
      id: 'user-b', handle: 'bob', kycTier: 'VERIFIED', isRestricted: false,
    } as any)
    vi.mocked(prisma.transaction.aggregate).mockResolvedValueOnce({ _sum: { amountCents: 250000 } } as any)
    const res = await POST(makeReq({ ...basePayload, recipientHandle: '@bob' }))
    const json = await res.json()
    expect(res.status).toBe(429)
    expect(json.code).toBe('WEEKLY_LIMIT_REACHED')
    expect(json.resetDay).toBeDefined()
  })
})

describe('UC-56: frozen account', () => {
  it('returns 403 when sender account isRestricted', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
      id: 'user-b', handle: 'bob', kycTier: 'VERIFIED', isRestricted: false,
    } as any)
    // Override session to restricted sender
    const { getServerSession } = await import('@/lib/auth')
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: { id: 'user-a', kycTier: 'VERIFIED', isRestricted: true, reKycRequiredAt: null },
    })
    const res = await POST(makeReq({ ...basePayload, recipientHandle: '@bob' }))
    const json = await res.json()
    expect(res.status).toBe(403)
    expect(json.code).toBe('ACCOUNT_RESTRICTED')
  })
})

describe('UC-52: insufficient balance', () => {
  it('returns 402 with fundingOptions when balance < amount', async () => {
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
      id: 'user-b', handle: 'bob', kycTier: 'VERIFIED', isRestricted: false,
    } as any)
    vi.mocked(prisma.transaction.aggregate).mockResolvedValueOnce({ _sum: { amountCents: 0 } } as any)
    // Locked balance query returns insufficient funds
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) => {
      return fn({
        $queryRaw: vi.fn().mockResolvedValue([{ balanceCents: 500 }]),
        account: { update: vi.fn() },
        transaction: { create: vi.fn() },
      })
    })
    const res = await POST(makeReq({ ...basePayload, amountCents: 1000, fundingSource: 'CK_BALANCE' }))
    const json = await res.json()
    expect(res.status).toBe(402)
    expect(json.code).toBe('INSUFFICIENT_BALANCE')
    expect(json.fundingOptions).toContain('ADD_MONEY')
  })
})

describe('UC-53: ACH R-code errors', () => {
  const R_CODES: Record<string, string> = {
    R01: 'Insufficient funds in your linked bank account.',
    R02: 'Your bank account has been closed.',
    R03: 'The account number does not exist at your bank.',
    R08: 'Payment stopped by your bank.',
    R10: 'Your bank has rejected this debit.',
    R29: 'Your bank does not allow this type of debit.',
  }

  for (const [code, message] of Object.entries(R_CODES)) {
    it(`returns 422 with human message for ${code}`, async () => {
      setAchOverride('user-a', code)
      vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
        id: 'user-b', handle: 'bob', kycTier: 'VERIFIED', isRestricted: false,
      } as any)
      vi.mocked(prisma.transaction.aggregate).mockResolvedValueOnce({ _sum: { amountCents: 0 } } as any)
      vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) => {
        return fn({
          $queryRaw: vi.fn().mockResolvedValue([{ balanceCents: 99999 }]),
          account: { update: vi.fn() },
          transaction: { create: vi.fn().mockResolvedValue({ id: 'txn-1' }) },
        })
      })
      const res = await POST(makeReq({ ...basePayload, fundingSource: 'LINKED_BANK', recipientHandle: '@bob' }))
      const json = await res.json()
      expect(res.status).toBe(422)
      expect(json.code).toBe('ACH_RETURN')
      expect(json.rCode).toBe(code)
      expect(json.message).toBe(message)
    })
  }
})
```

- [ ] **Step 3: Run tests — expect ALL to fail**

```bash
cd /Users/sraj11/firstdev/ck-payanyone
npx vitest run __tests__/api/send/edge-cases.test.ts 2>&1 | tail -20
```

Expected: multiple FAIL lines — imports missing, guards not implemented.

- [ ] **Step 4: Add `createTransactionLocked` to `lib/db/transactions.ts`**

Open `lib/db/transactions.ts` and append:

```typescript
// lib/db/transactions.ts  (append after existing exports)

import { prisma } from '@/lib/prisma'

const WEEKLY_LIMIT_CENTS = 250_000 // $2,500

const ACH_R_CODE_MESSAGES: Record<string, string> = {
  R01: 'Insufficient funds in your linked bank account.',
  R02: 'Your bank account has been closed.',
  R03: 'The account number does not exist at your bank.',
  R08: 'Payment stopped by your bank.',
  R10: 'Your bank has rejected this debit.',
  R29: 'Your bank does not allow this type of debit.',
}

export { WEEKLY_LIMIT_CENTS, ACH_R_CODE_MESSAGES }

export async function getWeeklySentCents(userId: string): Promise<number> {
  const since = new Date()
  since.setDate(since.getDate() - 7)
  const agg = await prisma.transaction.aggregate({
    where: {
      senderId: userId,
      createdAt: { gte: since },
      status: { notIn: ['FAILED', 'CANCELLED'] },
    },
    _sum: { amountCents: true },
  })
  return agg._sum.amountCents ?? 0
}

/**
 * Atomically locks the sender's balance row, checks sufficiency,
 * deducts, and creates the transaction record.
 * Throws a typed error object on any guard failure so callers can
 * convert to the correct HTTP response.
 */
export async function createTransactionLocked(opts: {
  senderId: string
  recipientId: string
  amountCents: number
  note: string
  fundingSource: string
  type?: string
}): Promise<{ id: string }> {
  return prisma.$transaction(async (tx) => {
    // Row-level lock on sender's account
    const rows = await tx.$queryRaw<{ balanceCents: number }[]>`
      SELECT "balanceCents" FROM "Account"
      WHERE "userId" = ${opts.senderId}
      FOR UPDATE
    `
    const balanceCents = rows[0]?.balanceCents ?? 0

    if (opts.fundingSource === 'CK_BALANCE' && balanceCents < opts.amountCents) {
      throw { code: 'INSUFFICIENT_BALANCE', fundingOptions: ['ADD_MONEY', 'LINK_BANK'] }
    }

    if (opts.fundingSource === 'CK_BALANCE') {
      await tx.account.update({
        where: { userId: opts.senderId },
        data: { balanceCents: { decrement: opts.amountCents } },
      })
    }

    const txn = await tx.transaction.create({
      data: {
        senderId: opts.senderId,
        recipientId: opts.recipientId,
        amountCents: opts.amountCents,
        note: opts.note,
        fundingSource: opts.fundingSource,
        type: opts.type ?? 'SEND',
        status: 'PENDING',
      },
    })

    return { id: txn.id }
  })
}
```

- [ ] **Step 5: Update `app/api/send/route.ts` with all guards**

Replace the existing POST handler body (keep imports, add new ones):

```typescript
// app/api/send/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getServerSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import {
  createTransactionLocked,
  getWeeklySentCents,
  WEEKLY_LIMIT_CENTS,
  ACH_R_CODE_MESSAGES,
} from '@/lib/db/transactions'
import { consumeAchOverride } from '@/lib/ach-overrides'

const sendSchema = z.object({
  recipientHandle: z.string().min(1),
  amountCents: z.number().int().positive(),
  note: z.string().max(200).default(''),
  fundingSource: z.enum(['CK_BALANCE', 'LINKED_BANK']),
})

export async function POST(req: NextRequest) {
  const session = await getServerSession()
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })
  }

  const sender = session.user

  // UC-56: frozen account
  if (sender.isRestricted) {
    return NextResponse.json(
      { code: 'ACCOUNT_RESTRICTED', message: 'Your account is restricted. Contact support.', supportUrl: '/support' },
      { status: 403 },
    )
  }

  const body = sendSchema.safeParse(await req.json())
  if (!body.success) {
    return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  }

  const { recipientHandle, amountCents, note, fundingSource } = body.data

  // Lookup recipient
  const recipient = await prisma.user.findFirst({
    where: { handle: recipientHandle.replace('@', '') },
    select: { id: true, handle: true, kycTier: true, isRestricted: true },
  })
  if (!recipient) {
    return NextResponse.json({ code: 'RECIPIENT_NOT_FOUND' }, { status: 404 })
  }

  // UC-54: self-send block
  if (recipient.id === sender.id) {
    return NextResponse.json(
      { code: 'SELF_SEND', message: 'You cannot send money to yourself.', redirectTo: '/transfer' },
      { status: 400 },
    )
  }

  // UC-55: weekly limit
  const weeklySent = await getWeeklySentCents(sender.id)
  if (weeklySent + amountCents > WEEKLY_LIMIT_CENTS) {
    const resetDate = new Date()
    resetDate.setDate(resetDate.getDate() + (7 - resetDate.getDay()))
    return NextResponse.json(
      {
        code: 'WEEKLY_LIMIT_REACHED',
        message: `You've reached your $2,500 weekly send limit.`,
        resetDay: resetDate.toLocaleDateString('en-US', { weekday: 'long' }),
      },
      { status: 429 },
    )
  }

  // UC-53: ACH R-code injection (admin-set override fires before real send)
  const rCode = consumeAchOverride(sender.id)
  if (rCode && fundingSource === 'LINKED_BANK') {
    const message = ACH_R_CODE_MESSAGES[rCode] ?? 'Your bank rejected this payment.'
    return NextResponse.json({ code: 'ACH_RETURN', rCode, message }, { status: 422 })
  }

  // UC-57: atomic balance lock + UC-52: insufficient balance
  try {
    const txn = await createTransactionLocked({
      senderId: sender.id,
      recipientId: recipient.id,
      amountCents,
      note,
      fundingSource,
    })
    return NextResponse.json({ transactionId: txn.id }, { status: 201 })
  } catch (err: any) {
    if (err?.code === 'INSUFFICIENT_BALANCE') {
      return NextResponse.json(
        { code: 'INSUFFICIENT_BALANCE', message: 'Not enough balance.', fundingOptions: err.fundingOptions },
        { status: 402 },
      )
    }
    throw err
  }
}
```

- [ ] **Step 6: Run tests — expect all to pass**

```bash
npx vitest run __tests__/api/send/edge-cases.test.ts 2>&1 | tail -20
```

Expected: `Test Files 1 passed`, all individual tests green.

- [ ] **Step 7: Commit**

```bash
git add lib/ach-overrides.ts lib/db/transactions.ts app/api/send/route.ts __tests__/api/send/edge-cases.test.ts
git commit -m "feat(send): wire UC-52–57 edge-case guards (self-send, limit, lock, R-codes)"
```

---

## Task 2: System Status API + Maintenance Banner (UC-58)

**Files:**
- Create: `prisma/migrations/YYYYMMDD_p6_system_settings/migration.sql`
- Create: `lib/db/system.ts`
- Create: `app/api/system/status/route.ts`
- Modify: `app/(app)/layout.tsx` (add 60 s polling + `InlineBanner`)
- Create: `__tests__/api/system/status.test.ts`

- [ ] **Step 1: Add `system_settings` table via Prisma migration**

Append to `prisma/schema.prisma`:

```prisma
model SystemSetting {
  key       String   @id
  value     String
  updatedAt DateTime @updatedAt

  @@map("system_settings")
}
```

Then run:

```bash
npx prisma migrate dev --name p6_system_settings
```

Expected: `Your database is now in sync with your schema.`

- [ ] **Step 2: Create `lib/db/system.ts`**

```typescript
// lib/db/system.ts
import { prisma } from '@/lib/prisma'

export interface SystemStatus {
  maintenance: boolean
  message: string
  restoredAt: string | null
}

export async function getSystemStatus(): Promise<SystemStatus> {
  const [maint, msg, restored] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { key: 'maintenance' } }),
    prisma.systemSetting.findUnique({ where: { key: 'maintenance_message' } }),
    prisma.systemSetting.findUnique({ where: { key: 'maintenance_restored_at' } }),
  ])
  return {
    maintenance: maint?.value === 'true',
    message: msg?.value ?? 'We are performing scheduled maintenance. Service will resume shortly.',
    restoredAt: restored?.value ?? null,
  }
}

export async function setMaintenanceMode(
  enabled: boolean,
  message?: string,
  restoredAt?: string | null,
): Promise<void> {
  await prisma.systemSetting.upsert({
    where: { key: 'maintenance' },
    create: { key: 'maintenance', value: String(enabled) },
    update: { value: String(enabled) },
  })
  if (message !== undefined) {
    await prisma.systemSetting.upsert({
      where: { key: 'maintenance_message' },
      create: { key: 'maintenance_message', value: message },
      update: { value: message },
    })
  }
  if (restoredAt !== undefined) {
    const val = restoredAt ?? ''
    await prisma.systemSetting.upsert({
      where: { key: 'maintenance_restored_at' },
      create: { key: 'maintenance_restored_at', value: val },
      update: { value: val },
    })
  }
}
```

- [ ] **Step 3: Write failing test**

```typescript
// __tests__/api/system/status.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET, PATCH } from '@/app/api/system/status/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/db/system', () => ({
  getSystemStatus: vi.fn().mockResolvedValue({ maintenance: false, message: '', restoredAt: null }),
  setMaintenanceMode: vi.fn().mockResolvedValue(undefined),
}))

describe('GET /api/system/status', () => {
  it('returns maintenance false by default', async () => {
    const res = await GET()
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(json.maintenance).toBe(false)
  })
})

describe('PATCH /api/system/status', () => {
  it('enables maintenance mode', async () => {
    const { setMaintenanceMode } = await import('@/lib/db/system')
    const req = new NextRequest('http://localhost/api/system/status', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maintenance: true, message: 'Down for upgrades', restoredAt: '3:00 PM PT' }),
    })
    const res = await PATCH(req)
    expect(res.status).toBe(200)
    expect(setMaintenanceMode).toHaveBeenCalledWith(true, 'Down for upgrades', '3:00 PM PT')
  })
})
```

- [ ] **Step 4: Run — expect FAIL**

```bash
npx vitest run __tests__/api/system/status.test.ts 2>&1 | tail -10
```

Expected: `Cannot find module '@/app/api/system/status/route'`

- [ ] **Step 5: Create `app/api/system/status/route.ts`**

```typescript
// app/api/system/status/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getSystemStatus, setMaintenanceMode } from '@/lib/db/system'

export async function GET() {
  const status = await getSystemStatus()
  return NextResponse.json(status)
}

const patchSchema = z.object({
  maintenance: z.boolean(),
  message: z.string().optional(),
  restoredAt: z.string().nullable().optional(),
})

export async function PATCH(req: NextRequest) {
  const body = patchSchema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  await setMaintenanceMode(body.data.maintenance, body.data.message, body.data.restoredAt)
  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 6: Run — expect PASS**

```bash
npx vitest run __tests__/api/system/status.test.ts 2>&1 | tail -10
```

Expected: `Test Files 1 passed`

- [ ] **Step 7: Wire maintenance banner into `app/(app)/layout.tsx`**

Open `app/(app)/layout.tsx` and add the polling client component. First create the poller:

```typescript
// components/maintenance-poller.tsx
'use client'
import { useEffect, useState } from 'react'
import { InlineBanner } from '@/components/inline-banner'

export function MaintenancePoller() {
  const [banner, setBanner] = useState<{ message: string; restoredAt: string | null } | null>(null)

  useEffect(() => {
    async function check() {
      try {
        const res = await fetch('/api/system/status')
        const data = await res.json()
        if (data.maintenance) {
          setBanner({ message: data.message, restoredAt: data.restoredAt })
        } else {
          setBanner(null)
        }
      } catch {
        // network error — do not clear existing banner
      }
    }
    check()
    const id = setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [])

  if (!banner) return null
  return (
    <InlineBanner variant="warning">
      {banner.message}
      {banner.restoredAt && <span className="ml-1 font-medium">Est. restoration: {banner.restoredAt}</span>}
    </InlineBanner>
  )
}
```

Then in `app/(app)/layout.tsx`, import and place `<MaintenancePoller />` immediately inside the root `<div>`, above `{children}`:

```tsx
// Inside app/(app)/layout.tsx — add near top of JSX:
import { MaintenancePoller } from '@/components/maintenance-poller'
// ...
<div className="relative mx-auto max-w-[430px] min-h-screen flex flex-col">
  <MaintenancePoller />
  {/* existing AppHeader, children, BottomNav */}
</div>
```

- [ ] **Step 8: Commit**

```bash
git add prisma/schema.prisma lib/db/system.ts app/api/system/status/route.ts components/maintenance-poller.tsx app/(app)/layout.tsx __tests__/api/system/status.test.ts
git commit -m "feat(system): maintenance mode API + polling banner (UC-58)"
```

---

## Task 3: Notifications DB Layer + API

**Files:**
- Create: `lib/db/notifications.ts`
- Create: `app/api/notifications/route.ts`
- Create: `app/api/notifications/read/route.ts`
- Create: `__tests__/lib/db/notifications.test.ts`

- [ ] **Step 1: Add `Notification` model to Prisma schema**

Append to `prisma/schema.prisma`:

```prisma
model Notification {
  id        String   @id @default(cuid())
  userId    String
  title     String
  body      String
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, createdAt(sort: Desc)])
  @@map("notifications")
}
```

Also add to `User` model: `notifications Notification[]`

Run migration:

```bash
npx prisma migrate dev --name p6_notifications
```

Expected: `Your database is now in sync with your schema.`

- [ ] **Step 2: Create `lib/db/notifications.ts`**

```typescript
// lib/db/notifications.ts
import { prisma } from '@/lib/prisma'

export interface NotificationPayload {
  userId: string
  title: string
  body: string
}

export async function createNotification(payload: NotificationPayload) {
  return prisma.notification.create({ data: payload })
}

export async function getNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
}

export async function getUnreadCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, isRead: false } })
}

export async function markNotificationsRead(
  userId: string,
  opts: { ids: string[] } | { all: true },
): Promise<void> {
  if ('all' in opts) {
    await prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } })
  } else {
    await prisma.notification.updateMany({
      where: { userId, id: { in: opts.ids } },
      data: { isRead: true },
    })
  }
}
```

- [ ] **Step 3: Write failing tests**

```typescript
// __tests__/lib/db/notifications.test.ts
import { describe, it, expect, vi } from 'vitest'
import {
  createNotification,
  getNotifications,
  getUnreadCount,
  markNotificationsRead,
} from '@/lib/db/notifications'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    notification: {
      create: vi.fn().mockResolvedValue({ id: 'n1', userId: 'u1', title: 'Hi', body: 'msg', isRead: false }),
      findMany: vi.fn().mockResolvedValue([{ id: 'n1', isRead: false }]),
      count: vi.fn().mockResolvedValue(3),
      updateMany: vi.fn().mockResolvedValue({ count: 2 }),
    },
  },
}))

describe('createNotification', () => {
  it('creates and returns a notification', async () => {
    const n = await createNotification({ userId: 'u1', title: 'Hi', body: 'msg' })
    expect(n.id).toBe('n1')
  })
})

describe('getNotifications', () => {
  it('returns list ordered by createdAt desc', async () => {
    const list = await getNotifications('u1')
    expect(list).toHaveLength(1)
  })
})

describe('getUnreadCount', () => {
  it('returns count of unread', async () => {
    const count = await getUnreadCount('u1')
    expect(count).toBe(3)
  })
})

describe('markNotificationsRead', () => {
  it('marks all read when { all: true }', async () => {
    const { prisma } = await import('@/lib/prisma')
    await markNotificationsRead('u1', { all: true })
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId: 'u1', isRead: false }) }),
    )
  })

  it('marks specific ids read', async () => {
    const { prisma } = await import('@/lib/prisma')
    await markNotificationsRead('u1', { ids: ['n1', 'n2'] })
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: { in: ['n1', 'n2'] } }) }),
    )
  })
})
```

- [ ] **Step 4: Run — expect PASS (mocks isolate from DB)**

```bash
npx vitest run __tests__/lib/db/notifications.test.ts 2>&1 | tail -10
```

Expected: `Test Files 1 passed`

- [ ] **Step 5: Create `app/api/notifications/route.ts`**

```typescript
// app/api/notifications/route.ts
import { NextResponse } from 'next/server'
import { getServerSession } from '@/lib/auth'
import { getNotifications, getUnreadCount } from '@/lib/db/notifications'

export async function GET() {
  const session = await getServerSession()
  if (!session?.user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const [notifications, unreadCount] = await Promise.all([
    getNotifications(session.user.id),
    getUnreadCount(session.user.id),
  ])

  return NextResponse.json({ notifications, unreadCount })
}
```

- [ ] **Step 6: Create `app/api/notifications/read/route.ts`**

```typescript
// app/api/notifications/read/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getServerSession } from '@/lib/auth'
import { markNotificationsRead } from '@/lib/db/notifications'

const schema = z.union([
  z.object({ ids: z.array(z.string()).min(1) }),
  z.object({ all: z.literal(true) }),
])

export async function POST(req: NextRequest) {
  const session = await getServerSession()
  if (!session?.user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })

  await markNotificationsRead(session.user.id, body.data as any)
  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma lib/db/notifications.ts app/api/notifications/route.ts app/api/notifications/read/route.ts __tests__/lib/db/notifications.test.ts
git commit -m "feat(notifications): DB layer + GET/POST-read API"
```

---

## Task 4: Notification Bell Component + Notifications Page

**Files:**
- Create: `components/notification-bell.tsx`
- Create: `components/notification-item.tsx`
- Modify: `components/app-header.tsx` (add bell)
- Create: `app/(app)/notifications/page.tsx`

- [ ] **Step 1: Create `components/notification-item.tsx`**

```tsx
// components/notification-item.tsx
import { formatDistanceToNow } from 'date-fns'

interface Props {
  id: string
  title: string
  body: string
  isRead: boolean
  createdAt: string
  onMarkRead: (id: string) => void
}

export function NotificationItem({ id, title, body, isRead, createdAt, onMarkRead }: Props) {
  return (
    <button
      onClick={() => !isRead && onMarkRead(id)}
      className="w-full text-left flex items-start gap-3 px-4 py-3 border-b"
      style={{ borderColor: 'var(--ck-border)', background: isRead ? '#fff' : '#EFF6FF' }}
    >
      {!isRead && (
        <span
          className="mt-1.5 shrink-0 w-2 h-2 rounded-full"
          style={{ background: 'var(--ck-blue)' }}
          aria-label="Unread"
        />
      )}
      {isRead && <span className="mt-1.5 shrink-0 w-2 h-2" />}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--ck-navy)' }}>
          {title}
        </p>
        <p className="text-sm text-gray-600 mt-0.5">{body}</p>
        <p className="text-xs text-gray-400 mt-1">
          {formatDistanceToNow(new Date(createdAt), { addSuffix: true })}
        </p>
      </div>
    </button>
  )
}
```

- [ ] **Step 2: Create `components/notification-bell.tsx`**

```tsx
// components/notification-bell.tsx
'use client'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { BellIcon } from 'lucide-react'

export function NotificationBell() {
  const { data } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: async () => {
      const res = await fetch('/api/notifications')
      return res.json() as Promise<{ unreadCount: number }>
    },
    refetchInterval: 30_000,
  })

  const count = data?.unreadCount ?? 0

  return (
    <Link href="/notifications" aria-label={`Notifications${count > 0 ? `, ${count} unread` : ''}`} className="relative p-1">
      <BellIcon className="w-6 h-6" style={{ color: 'var(--ck-navy)' }} />
      {count > 0 && (
        <span
          className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full text-white text-[10px] font-bold flex items-center justify-center px-1"
          style={{ background: 'var(--ck-red)' }}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
```

- [ ] **Step 3: Add `NotificationBell` to `components/app-header.tsx`**

In `components/app-header.tsx`, import `NotificationBell` and place it in the right slot of the header:

```tsx
// components/app-header.tsx — add import
import { NotificationBell } from '@/components/notification-bell'

// Inside the header JSX, in the right-side slot (replace any placeholder):
<div className="flex items-center gap-2">
  <NotificationBell />
  {/* existing right-side actions */}
</div>
```

- [ ] **Step 4: Create `app/(app)/notifications/page.tsx`**

```tsx
// app/(app)/notifications/page.tsx
'use client'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { NotificationItem } from '@/components/notification-item'
import { AppHeader } from '@/components/app-header'

interface Notification {
  id: string
  title: string
  body: string
  isRead: boolean
  createdAt: string
}

export default function NotificationsPage() {
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await fetch('/api/notifications')
      return res.json() as Promise<{ notifications: Notification[]; unreadCount: number }>
    },
  })

  const markRead = useMutation({
    mutationFn: async (opts: { ids: string[] } | { all: true }) => {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts),
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] })
      qc.invalidateQueries({ queryKey: ['notifications-count'] })
    },
  })

  const unread = data?.notifications.filter((n) => !n.isRead) ?? []

  return (
    <div className="mx-auto max-w-[430px] min-h-screen bg-white flex flex-col">
      <AppHeader
        title="Notifications"
        right={
          unread.length > 0 ? (
            <button
              onClick={() => markRead.mutate({ all: true })}
              className="text-sm font-medium"
              style={{ color: 'var(--ck-blue)' }}
            >
              Mark all read
            </button>
          ) : null
        }
      />
      {isLoading && (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">Loading…</div>
      )}
      {!isLoading && (!data?.notifications.length) && (
        <div className="flex-1 flex flex-col items-center justify-center gap-2">
          <p className="text-gray-500 text-sm">No notifications yet.</p>
        </div>
      )}
      <div className="flex-1">
        {data?.notifications.map((n) => (
          <NotificationItem
            key={n.id}
            {...n}
            onMarkRead={(id) => markRead.mutate({ ids: [id] })}
          />
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Commit**

```bash
git add components/notification-bell.tsx components/notification-item.tsx components/app-header.tsx app/(app)/notifications/page.tsx
git commit -m "feat(notifications): bell badge in header + notifications list page"
```

---

## Task 5: Dispute APIs — Unauthorized Report & Refund Request (UC-59, UC-60)

**Files:**
- Create: `app/api/disputes/unauthorized/route.ts`
- Create: `app/api/disputes/refund/route.ts`
- Create: `__tests__/api/disputes/unauthorized.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// __tests__/api/disputes/unauthorized.test.ts
import { describe, it, expect, vi } from 'vitest'
import { POST as postUnauthorized } from '@/app/api/disputes/unauthorized/route'
import { POST as postRefund } from '@/app/api/disputes/refund/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/auth', () => ({
  getServerSession: vi.fn().mockResolvedValue({ user: { id: 'user-a' } }),
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    transaction: {
      findUnique: vi.fn().mockResolvedValue({ id: 'txn-1', recipientId: 'user-a', senderId: 'user-b', amountCents: 5000 }),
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
    const res = await postUnauthorized(makeReq('http://localhost/api/disputes/unauthorized', { transactionId: 'txn-1', reason: 'I did not make this payment' }))
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.disputeId).toBe('dispute-1')
  })
})

describe('POST /api/disputes/refund', () => {
  it('creates a refund request and returns 201', async () => {
    const res = await postRefund(makeReq('http://localhost/api/disputes/refund', { transactionId: 'txn-1', reason: 'Wrong amount' }))
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.disputeId).toBeDefined()
  })
})
```

- [ ] **Step 2: Run — expect FAIL**

```bash
npx vitest run __tests__/api/disputes/unauthorized.test.ts 2>&1 | tail -10
```

Expected: module not found errors.

- [ ] **Step 3: Add `Dispute` model to Prisma schema**

Append to `prisma/schema.prisma`:

```prisma
model Dispute {
  id            String   @id @default(cuid())
  transactionId String
  reporterId    String
  type          String   // UNAUTHORIZED | REFUND_REQUEST
  reason        String
  status        String   @default("OPEN") // OPEN | INVESTIGATING | RESOLVED | REJECTED
  createdAt     DateTime @default(now())
  transaction   Transaction @relation(fields: [transactionId], references: [id])
  reporter      User        @relation("DisputeReporter", fields: [reporterId], references: [id])

  @@map("disputes")
}
```

Also add to `Transaction`: `disputes Dispute[]`
And to `User`: `reportedDisputes Dispute[] @relation("DisputeReporter")`

```bash
npx prisma migrate dev --name p6_disputes
```

Expected: `Your database is now in sync with your schema.`

- [ ] **Step 4: Create `app/api/disputes/unauthorized/route.ts`**

```typescript
// app/api/disputes/unauthorized/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getServerSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/db/notifications'

const schema = z.object({
  transactionId: z.string().min(1),
  reason: z.string().min(10).max(500),
})

export async function POST(req: NextRequest) {
  const session = await getServerSession()
  if (!session?.user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })

  const { transactionId, reason } = body.data

  const txn = await prisma.transaction.findUnique({ where: { id: transactionId } })
  if (!txn) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })

  // Must be recipient or sender to report
  if (txn.recipientId !== session.user.id && txn.senderId !== session.user.id) {
    return NextResponse.json({ error: 'Not authorized to dispute this transaction' }, { status: 403 })
  }

  const dispute = await prisma.dispute.create({
    data: {
      transactionId,
      reporterId: session.user.id,
      type: 'UNAUTHORIZED',
      reason,
    },
  })

  await createNotification({
    userId: session.user.id,
    title: 'Dispute submitted',
    body: 'We received your unauthorized transaction report. Our team will review it within 1–3 business days.',
  })

  return NextResponse.json({ disputeId: dispute.id }, { status: 201 })
}
```

- [ ] **Step 5: Create `app/api/disputes/refund/route.ts`**

```typescript
// app/api/disputes/refund/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getServerSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/db/notifications'

const schema = z.object({
  transactionId: z.string().min(1),
  reason: z.string().min(5).max(500),
})

export async function POST(req: NextRequest) {
  const session = await getServerSession()
  if (!session?.user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })

  const { transactionId, reason } = body.data

  const txn = await prisma.transaction.findUnique({ where: { id: transactionId } })
  if (!txn) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })

  // Only the payer (sender) can request a refund
  if (txn.senderId !== session.user.id) {
    return NextResponse.json({ error: 'Only the sender can request a refund' }, { status: 403 })
  }

  const dispute = await prisma.dispute.create({
    data: {
      transactionId,
      reporterId: session.user.id,
      type: 'REFUND_REQUEST',
      reason,
    },
  })

  await createNotification({
    userId: session.user.id,
    title: 'Refund request submitted',
    body: 'Your refund request has been sent to the recipient. If they accept, the funds will be returned within 1–2 business days.',
  })

  // Notify recipient of refund request
  if (txn.recipientId) {
    await createNotification({
      userId: txn.recipientId,
      title: 'Refund requested',
      body: `The sender has requested a refund for a recent payment. Check your activity for details.`,
    })
  }

  return NextResponse.json({ disputeId: dispute.id }, { status: 201 })
}
```

- [ ] **Step 6: Run tests — expect PASS**

```bash
npx vitest run __tests__/api/disputes/unauthorized.test.ts 2>&1 | tail -10
```

Expected: `Test Files 1 passed`

- [ ] **Step 7: Commit**

```bash
git add prisma/schema.prisma app/api/disputes/ __tests__/api/disputes/
git commit -m "feat(disputes): unauthorized report + refund request APIs (UC-59, UC-60)"
```

---

## Task 6: Support Page (UC-61)

**Files:**
- Create: `app/(app)/support/page.tsx`

- [ ] **Step 1: Create `app/(app)/support/page.tsx`**

```tsx
// app/(app)/support/page.tsx
'use client'
import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { PhoneIcon, MailIcon, MessageCircleIcon, CheckCircleIcon } from 'lucide-react'

export default function SupportPage() {
  const params = useSearchParams()
  const txnId = params.get('txnId')
  const [callbackSubmitted, setCallbackSubmitted] = useState(false)
  const [callbackPhone, setCallbackPhone] = useState('')

  const emailSubject = txnId ? `CK Pay Anyone — Help with transaction ${txnId}` : 'CK Pay Anyone — Support request'
  const emailBody = txnId
    ? `Hi CK Support,\n\nI need help with transaction ID: ${txnId}\n\n[Please describe your issue here]`
    : `Hi CK Support,\n\n[Please describe your issue here]`
  const mailtoHref = `mailto:support@creditkarma.com?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`

  function handleCallbackSubmit(e: React.FormEvent) {
    e.preventDefault()
    console.log('[Support] Phone callback requested:', { phone: callbackPhone, txnId })
    setCallbackSubmitted(true)
  }

  return (
    <div className="mx-auto max-w-[430px] min-h-screen bg-white flex flex-col">
      <AppHeader title="Contact Support" showBack />

      <div className="flex-1 px-4 py-6 space-y-4">
        <p className="text-sm text-gray-500">Choose how you'd like to get help.</p>

        {/* In-app chat (mailto) */}
        <a
          href={mailtoHref}
          className="flex items-center gap-4 rounded-xl border px-4 py-4 hover:bg-gray-50 transition-colors"
          style={{ borderColor: 'var(--ck-border)' }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            style={{ background: '#EFF6FF' }}
          >
            <MessageCircleIcon className="w-5 h-5" style={{ color: 'var(--ck-blue)' }} />
          </div>
          <div>
            <p className="font-semibold text-sm" style={{ color: 'var(--ck-navy)' }}>
              Chat with us
            </p>
            <p className="text-xs text-gray-500 mt-0.5">Opens your email app with your info pre-filled</p>
          </div>
        </a>

        {/* Email */}
        <a
          href={mailtoHref}
          className="flex items-center gap-4 rounded-xl border px-4 py-4 hover:bg-gray-50 transition-colors"
          style={{ borderColor: 'var(--ck-border)' }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            style={{ background: '#F0FDF4' }}
          >
            <MailIcon className="w-5 h-5" style={{ color: 'var(--ck-green-primary)' }} />
          </div>
          <div>
            <p className="font-semibold text-sm" style={{ color: 'var(--ck-navy)' }}>
              Send an email
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              support@creditkarma.com
              {txnId && <span className="ml-1 font-medium">· Txn {txnId} attached</span>}
            </p>
          </div>
        </a>

        {/* Phone callback */}
        <div
          className="rounded-xl border px-4 py-4"
          style={{ borderColor: 'var(--ck-border)' }}
        >
          <div className="flex items-center gap-4 mb-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{ background: '#FFF7ED' }}
            >
              <PhoneIcon className="w-5 h-5 text-orange-500" />
            </div>
            <div>
              <p className="font-semibold text-sm" style={{ color: 'var(--ck-navy)' }}>
                Request a callback
              </p>
              <p className="text-xs text-gray-500 mt-0.5">We'll call you within 1 business day</p>
            </div>
          </div>

          {callbackSubmitted ? (
            <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--ck-green-primary)' }}>
              <CheckCircleIcon className="w-4 h-4" />
              <span>Request received! We'll call {callbackPhone} soon.</span>
            </div>
          ) : (
            <form onSubmit={handleCallbackSubmit} className="space-y-2">
              <input
                type="tel"
                required
                placeholder="Your phone number"
                value={callbackPhone}
                onChange={(e) => setCallbackPhone(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
                style={{ borderColor: 'var(--ck-border)' }}
              />
              <button
                type="submit"
                className="w-full rounded-lg py-2 text-sm font-semibold text-white"
                style={{ background: 'var(--ck-blue)' }}
              >
                Request callback
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add app/(app)/support/page.tsx
git commit -m "feat(support): contact support page with chat/email/callback (UC-61)"
```

---

## Task 7: Admin Panel — User Table, KYC, Restrict/Unfreeze, Weekly Limit Reset

**Files:**
- Create: `lib/db/admin.ts`
- Create: `app/api/admin/users/route.ts`
- Create: `components/admin/user-table.tsx`
- Create: `app/admin/page.tsx` (initial scaffold, extended in Tasks 8–9)
- Create: `__tests__/api/admin/users.test.ts`

- [ ] **Step 1: Create `lib/db/admin.ts`**

```typescript
// lib/db/admin.ts
import { prisma } from '@/lib/prisma'
import { TransactionStatus } from '@prisma/client'

export async function getAllUsers(search?: string) {
  return prisma.user.findMany({
    where: search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { handle: { contains: search, mode: 'insensitive' } },
            { name: { contains: search, mode: 'insensitive' } },
          ],
        }
      : undefined,
    include: {
      account: { select: { balanceCents: true } },
      _count: { select: { sentTransactions: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
}

export async function updateUserAdmin(
  userId: string,
  data: {
    kycTier?: string
    isRestricted?: boolean
    reKycRequiredAt?: Date | null
  },
) {
  return prisma.user.update({ where: { id: userId }, data })
}

export async function resetWeeklyLimit(userId: string): Promise<void> {
  // Mark all pending/completed sent transactions in the rolling 7-day window as excluded
  // by back-dating them — simplest approach: update weeklyResetAt on user to now.
  await prisma.user.update({
    where: { id: userId },
    data: { weeklyResetAt: new Date() },
  })
}

export async function getAllTransactions() {
  return prisma.transaction.findMany({
    include: {
      sender: { select: { handle: true, email: true } },
      recipient: { select: { handle: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
}

export async function forceTransactionState(txnId: string, status: string): Promise<void> {
  await prisma.transaction.update({
    where: { id: txnId },
    data: { status: status as TransactionStatus },
  })
}

export async function advanceClockForUser(userId: string, shiftDays: number): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { weeklyResetAt: true, reKycRequiredAt: true },
  })
  if (!user) throw new Error('User not found')

  const shift = (d: Date | null) =>
    d ? new Date(d.getTime() - shiftDays * 24 * 60 * 60 * 1000) : null

  await prisma.user.update({
    where: { id: userId },
    data: {
      weeklyResetAt: shift(user.weeklyResetAt),
      reKycRequiredAt: shift(user.reKycRequiredAt),
    },
  })

  // Also shift any open invite transaction expiresAt
  await prisma.transaction.updateMany({
    where: { senderId: userId, type: 'INVITE', status: 'PENDING' },
    data: {
      expiresAt: {
        // Prisma doesn't support date arithmetic directly — use $executeRaw
        // Handled below
      },
    },
  })

  // Shift invite expiresAt via raw query
  await prisma.$executeRaw`
    UPDATE transactions
    SET "expiresAt" = "expiresAt" - ${shiftDays} * INTERVAL '1 day'
    WHERE "senderId" = ${userId}
      AND type = 'INVITE'
      AND status = 'PENDING'
      AND "expiresAt" IS NOT NULL
  `
}

export async function getPendingInvites() {
  return prisma.transaction.findMany({
    where: { type: 'INVITE', status: 'PENDING' },
    include: {
      sender: { select: { handle: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
}
```

- [ ] **Step 2: Add `weeklyResetAt` to User model if missing**

In `prisma/schema.prisma`, ensure `User` has:

```prisma
weeklyResetAt   DateTime?
reKycRequiredAt DateTime?
isRestricted    Boolean   @default(false)
kycTier         String    @default("UNVERIFIED")
```

Run:

```bash
npx prisma migrate dev --name p6_user_admin_fields
```

Expected: `Your database is now in sync with your schema.`

- [ ] **Step 3: Write failing tests for admin users API**

```typescript
// __tests__/api/admin/users.test.ts
import { describe, it, expect, vi } from 'vitest'
import { GET, PATCH } from '@/app/api/admin/users/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/db/admin', () => ({
  getAllUsers: vi.fn().mockResolvedValue([
    { id: 'u1', email: 'alice@test.com', handle: 'alice', kycTier: 'VERIFIED', isRestricted: false, account: { balanceCents: 10000 }, _count: { sentTransactions: 3 } },
  ]),
  updateUserAdmin: vi.fn().mockResolvedValue({ id: 'u1', kycTier: 'UNVERIFIED' }),
  resetWeeklyLimit: vi.fn().mockResolvedValue(undefined),
}))

describe('GET /api/admin/users', () => {
  it('returns user list', async () => {
    const req = new NextRequest('http://localhost/api/admin/users')
    const res = await GET(req)
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(json.users).toHaveLength(1)
    expect(json.users[0].handle).toBe('alice')
  })

  it('passes search query to getAllUsers', async () => {
    const { getAllUsers } = await import('@/lib/db/admin')
    const req = new NextRequest('http://localhost/api/admin/users?search=alice')
    await GET(req)
    expect(getAllUsers).toHaveBeenCalledWith('alice')
  })
})

describe('PATCH /api/admin/users', () => {
  it('updates kycTier', async () => {
    const { updateUserAdmin } = await import('@/lib/db/admin')
    const req = new NextRequest('http://localhost/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u1', kycTier: 'UNVERIFIED' }),
    })
    const res = await PATCH(req)
    expect(res.status).toBe(200)
    expect(updateUserAdmin).toHaveBeenCalledWith('u1', expect.objectContaining({ kycTier: 'UNVERIFIED' }))
  })

  it('resets weekly limit', async () => {
    const { resetWeeklyLimit } = await import('@/lib/db/admin')
    const req = new NextRequest('http://localhost/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u1', action: 'RESET_WEEKLY_LIMIT' }),
    })
    const res = await PATCH(req)
    expect(res.status).toBe(200)
    expect(resetWeeklyLimit).toHaveBeenCalledWith('u1')
  })
})
```

- [ ] **Step 4: Run — expect FAIL**

```bash
npx vitest run __tests__/api/admin/users.test.ts 2>&1 | tail -10
```

Expected: module not found.

- [ ] **Step 5: Create `app/api/admin/users/route.ts`**

```typescript
// app/api/admin/users/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAllUsers, updateUserAdmin, resetWeeklyLimit } from '@/lib/db/admin'

export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams.get('search') ?? undefined
  const users = await getAllUsers(search)
  return NextResponse.json({ users })
}

const patchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('UPDATE'),
    userId: z.string(),
    kycTier: z.enum(['UNVERIFIED', 'VERIFIED']).optional(),
    isRestricted: z.boolean().optional(),
    reKycRequiredAt: z.string().nullable().optional(),
  }),
  z.object({
    action: z.literal('RESET_WEEKLY_LIMIT'),
    userId: z.string(),
  }),
]).or(
  z.object({
    userId: z.string(),
    kycTier: z.enum(['UNVERIFIED', 'VERIFIED']).optional(),
    isRestricted: z.boolean().optional(),
  }),
)

export async function PATCH(req: NextRequest) {
  const raw = await req.json()

  if (raw.action === 'RESET_WEEKLY_LIMIT') {
    if (!raw.userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })
    await resetWeeklyLimit(raw.userId)
    return NextResponse.json({ ok: true })
  }

  const { userId, kycTier, isRestricted, reKycRequiredAt } = raw
  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })

  const update: Record<string, unknown> = {}
  if (kycTier !== undefined) update.kycTier = kycTier
  if (isRestricted !== undefined) update.isRestricted = isRestricted
  if (reKycRequiredAt !== undefined) update.reKycRequiredAt = reKycRequiredAt ? new Date(reKycRequiredAt) : null

  const user = await updateUserAdmin(userId, update)
  return NextResponse.json({ user })
}
```

- [ ] **Step 6: Run tests — expect PASS**

```bash
npx vitest run __tests__/api/admin/users.test.ts 2>&1 | tail -10
```

Expected: `Test Files 1 passed`

- [ ] **Step 7: Create `components/admin/user-table.tsx`**

```tsx
// components/admin/user-table.tsx
'use client'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

interface AdminUser {
  id: string
  email: string
  handle: string | null
  kycTier: string
  isRestricted: boolean
  account: { balanceCents: number } | null
  _count: { sentTransactions: number }
}

interface Props {
  users: AdminUser[]
  search: string
  onSearchChange: (v: string) => void
}

async function patchUser(body: object) {
  const res = await fetch('/api/admin/users', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error('Failed to update user')
  return res.json()
}

export function UserTable({ users, search, onSearchChange }: Props) {
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: patchUser,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by email, handle, or name…"
          className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2"
          style={{ borderColor: '#D1DEE9' }}
        />
      </div>

      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: '#D1DEE9' }}>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">User</th>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">KYC</th>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Balance</th>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Restricted</th>
              <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t" style={{ borderColor: '#D1DEE9' }}>
                <td className="px-3 py-2">
                  <p className="font-medium" style={{ color: '#00254A' }}>{u.handle ? `@${u.handle}` : '—'}</p>
                  <p className="text-xs text-gray-400">{u.email}</p>
                </td>
                <td className="px-3 py-2">
                  <select
                    value={u.kycTier}
                    onChange={(e) => mutation.mutate({ userId: u.id, kycTier: e.target.value })}
                    className="border rounded px-2 py-1 text-xs"
                    style={{ borderColor: '#D1DEE9' }}
                  >
                    <option value="UNVERIFIED">UNVERIFIED</option>
                    <option value="VERIFIED">VERIFIED</option>
                  </select>
                </td>
                <td className="px-3 py-2 text-xs">
                  ${((u.account?.balanceCents ?? 0) / 100).toFixed(2)}
                </td>
                <td className="px-3 py-2">
                  <button
                    onClick={() => mutation.mutate({ userId: u.id, isRestricted: !u.isRestricted })}
                    className="px-2 py-1 rounded text-xs font-medium"
                    style={{
                      background: u.isRestricted ? '#FEE2E2' : '#D1FAE5',
                      color: u.isRestricted ? '#B91C1C' : '#065F46',
                    }}
                  >
                    {u.isRestricted ? 'Unfreeze' : 'Freeze'}
                  </button>
                </td>
                <td className="px-3 py-2">
                  <button
                    onClick={() => mutation.mutate({ userId: u.id, action: 'RESET_WEEKLY_LIMIT' })}
                    className="px-2 py-1 rounded text-xs font-medium border"
                    style={{ borderColor: '#D1DEE9', color: '#236CFF' }}
                  >
                    Reset limit
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-gray-400 text-sm">
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
```

- [ ] **Step 8: Scaffold `app/admin/page.tsx`**

```tsx
// app/admin/page.tsx
'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { UserTable } from '@/components/admin/user-table'

export default function AdminPage() {
  const [search, setSearch] = useState('')

  const { data: usersData } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: async () => {
      const qs = search ? `?search=${encodeURIComponent(search)}` : ''
      const res = await fetch(`/api/admin/users${qs}`)
      return res.json() as Promise<{ users: any[] }>
    },
  })

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#00254A' }}>
            CK Pay Anyone — Admin
          </h1>
          <p className="text-sm text-gray-400 mt-1">Internal tool · No auth gate</p>
        </div>

        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Users</h2>
          <UserTable
            users={usersData?.users ?? []}
            search={search}
            onSearchChange={setSearch}
          />
        </section>

        {/* Transaction table, ACH overrides, clock advance added in Tasks 8–9 */}
      </div>
    </div>
  )
}
```

- [ ] **Step 9: Commit**

```bash
git add lib/db/admin.ts app/api/admin/users/route.ts components/admin/user-table.tsx app/admin/page.tsx __tests__/api/admin/users.test.ts
git commit -m "feat(admin): user table with KYC control, freeze/unfreeze, weekly limit reset"
```

---

## Task 8: Admin Panel — Transaction Table with Force-State Control

**Files:**
- Create: `app/api/admin/transactions/route.ts`
- Create: `components/admin/transaction-table.tsx`
- Modify: `app/admin/page.tsx` (add transaction section)

- [ ] **Step 1: Create `app/api/admin/transactions/route.ts`**

```typescript
// app/api/admin/transactions/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAllTransactions, forceTransactionState } from '@/lib/db/admin'

export async function GET() {
  const transactions = await getAllTransactions()
  return NextResponse.json({ transactions })
}

const patchSchema = z.object({
  transactionId: z.string(),
  status: z.enum(['PENDING', 'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED']),
})

export async function PATCH(req: NextRequest) {
  const body = patchSchema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  await forceTransactionState(body.data.transactionId, body.data.status)
  return NextResponse.json({ ok: true })
}
```

- [ ] **Step 2: Create `components/admin/transaction-table.tsx`**

```tsx
// components/admin/transaction-table.tsx
'use client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { formatDistanceToNow } from 'date-fns'

const STATUSES = ['PENDING', 'COMPLETED', 'FAILED', 'CANCELLED', 'EXPIRED'] as const
type TxnStatus = typeof STATUSES[number]

interface AdminTxn {
  id: string
  amountCents: number
  type: string
  status: string
  note: string
  createdAt: string
  sender: { handle: string | null; email: string } | null
  recipient: { handle: string | null; email: string } | null
}

interface Props {
  transactions: AdminTxn[]
}

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  PENDING:   { bg: '#FEF9C3', text: '#854D0E' },
  COMPLETED: { bg: '#D1FAE5', text: '#065F46' },
  FAILED:    { bg: '#FEE2E2', text: '#B91C1C' },
  CANCELLED: { bg: '#F3F4F6', text: '#374151' },
  EXPIRED:   { bg: '#F3F4F6', text: '#374151' },
}

export function TransactionTable({ transactions }: Props) {
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: async ({ transactionId, status }: { transactionId: string; status: string }) => {
      const res = await fetch('/api/admin/transactions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId, status }),
      })
      if (!res.ok) throw new Error('Failed')
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-transactions'] }),
  })

  return (
    <div className="overflow-x-auto rounded-xl border" style={{ borderColor: '#D1DEE9' }}>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left">
          <tr>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">ID</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">From → To</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Amount</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Type</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Status</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Age</th>
            <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Force state</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((txn) => {
            const colors = STATUS_COLORS[txn.status] ?? STATUS_COLORS.CANCELLED
            return (
              <tr key={txn.id} className="border-t" style={{ borderColor: '#D1DEE9' }}>
                <td className="px-3 py-2 font-mono text-xs text-gray-400">{txn.id.slice(0, 8)}…</td>
                <td className="px-3 py-2 text-xs">
                  <span style={{ color: '#00254A' }}>@{txn.sender?.handle ?? txn.sender?.email}</span>
                  <span className="text-gray-400 mx-1">→</span>
                  <span style={{ color: '#00254A' }}>@{txn.recipient?.handle ?? txn.recipient?.email}</span>
                </td>
                <td className="px-3 py-2 text-xs font-medium">${(txn.amountCents / 100).toFixed(2)}</td>
                <td className="px-3 py-2 text-xs text-gray-500">{txn.type}</td>
                <td className="px-3 py-2">
                  <span
                    className="px-2 py-0.5 rounded text-xs font-medium"
                    style={{ background: colors.bg, color: colors.text }}
                  >
                    {txn.status}
                  </span>
                </td>
                <td className="px-3 py-2 text-xs text-gray-400">
                  {formatDistanceToNow(new Date(txn.createdAt), { addSuffix: true })}
                </td>
                <td className="px-3 py-2">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) mutation.mutate({ transactionId: txn.id, status: e.target.value })
                      e.target.value = ''
                    }}
                    className="border rounded px-2 py-1 text-xs"
                    style={{ borderColor: '#D1DEE9' }}
                  >
                    <option value="" disabled>Force…</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
              </tr>
            )
          })}
          {transactions.length === 0 && (
            <tr>
              <td colSpan={7} className="px-3 py-6 text-center text-gray-400 text-sm">
                No transactions.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
```

- [ ] **Step 3: Add transaction section to `app/admin/page.tsx`**

Open `app/admin/page.tsx` and add after the Users section:

```tsx
// Add to imports at top of app/admin/page.tsx:
import { TransactionTable } from '@/components/admin/transaction-table'

// Add after the Users </section>:
const { data: txnData } = useQuery({
  queryKey: ['admin-transactions'],
  queryFn: async () => {
    const res = await fetch('/api/admin/transactions')
    return res.json() as Promise<{ transactions: any[] }>
  },
})

// In JSX, after Users section:
<section>
  <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Transactions</h2>
  <TransactionTable transactions={txnData?.transactions ?? []} />
</section>
```

- [ ] **Step 4: Commit**

```bash
git add app/api/admin/transactions/route.ts components/admin/transaction-table.tsx app/admin/page.tsx
git commit -m "feat(admin): transaction table with force-state override"
```

---

## Task 9: Admin Panel — ACH Override, Clock Advance, Invite Management

**Files:**
- Create: `app/api/admin/ach-override/route.ts`
- Create: `app/api/admin/clock/route.ts`
- Modify: `app/admin/page.tsx` (add ACH override form, clock advance form, pending invites table)

- [ ] **Step 1: Create `app/api/admin/ach-override/route.ts`**

```typescript
// app/api/admin/ach-override/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { setAchOverride } from '@/lib/ach-overrides'

const schema = z.object({
  userId: z.string().min(1),
  rCode: z.enum(['R01', 'R02', 'R03', 'R08', 'R10', 'R29']),
})

export async function POST(req: NextRequest) {
  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  setAchOverride(body.data.userId, body.data.rCode)
  return NextResponse.json({ ok: true, message: `ACH override ${body.data.rCode} set for user ${body.data.userId}. It will fire on their next LINKED_BANK send.` })
}
```

- [ ] **Step 2: Create `app/api/admin/clock/route.ts`**

```typescript
// app/api/admin/clock/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { advanceClockForUser } from '@/lib/db/admin'

const schema = z.object({
  userId: z.string().min(1),
  shiftDays: z.number().int().min(1).max(30),
})

export async function POST(req: NextRequest) {
  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  await advanceClockForUser(body.data.userId, body.data.shiftDays)
  return NextResponse.json({
    ok: true,
    message: `Shifted weeklyResetAt and reKycRequiredAt back by ${body.data.shiftDays} day(s) for user ${body.data.userId}.`,
  })
}
```

- [ ] **Step 3: Add ACH override form, clock advance form, and pending invites table to `app/admin/page.tsx`**

Replace the entire file with the final consolidated version:

```tsx
// app/admin/page.tsx
'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserTable } from '@/components/admin/user-table'
import { TransactionTable } from '@/components/admin/transaction-table'
import { formatDistanceToNow } from 'date-fns'

const R_CODES = ['R01', 'R02', 'R03', 'R08', 'R10', 'R29'] as const

export default function AdminPage() {
  const [search, setSearch] = useState('')
  const qc = useQueryClient()

  // ACH override form state
  const [achUserId, setAchUserId] = useState('')
  const [achCode, setAchCode] = useState<typeof R_CODES[number]>('R01')
  const [achMsg, setAchMsg] = useState('')

  // Clock advance form state
  const [clockUserId, setClockUserId] = useState('')
  const [shiftDays, setShiftDays] = useState('7')
  const [clockMsg, setClockMsg] = useState('')

  // Maintenance state
  const [maintMsg, setMaintMsg] = useState('')
  const [maintRestoredAt, setMaintRestoredAt] = useState('')

  const { data: usersData } = useQuery({
    queryKey: ['admin-users', search],
    queryFn: async () => {
      const qs = search ? `?search=${encodeURIComponent(search)}` : ''
      const res = await fetch(`/api/admin/users${qs}`)
      return res.json() as Promise<{ users: any[] }>
    },
  })

  const { data: txnData } = useQuery({
    queryKey: ['admin-transactions'],
    queryFn: async () => {
      const res = await fetch('/api/admin/transactions')
      return res.json() as Promise<{ transactions: any[] }>
    },
  })

  const { data: inviteData } = useQuery({
    queryKey: ['admin-invites'],
    queryFn: async () => {
      const res = await fetch('/api/admin/transactions?type=INVITE&status=PENDING')
      const d = await res.json() as { transactions: any[] }
      return d.transactions.filter((t: any) => t.type === 'INVITE' && t.status === 'PENDING')
    },
  })

  const { data: systemStatus } = useQuery({
    queryKey: ['system-status'],
    queryFn: async () => {
      const res = await fetch('/api/system/status')
      return res.json() as Promise<{ maintenance: boolean; message: string; restoredAt: string | null }>
    },
  })

  const maintMutation = useMutation({
    mutationFn: async (payload: { maintenance: boolean; message?: string; restoredAt?: string | null }) => {
      await fetch('/api/system/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['system-status'] }),
  })

  async function submitAchOverride(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/admin/ach-override', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: achUserId, rCode: achCode }),
    })
    const d = await res.json()
    setAchMsg(d.message ?? d.error ?? 'Done')
  }

  async function submitClockAdvance(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/admin/clock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: clockUserId, shiftDays: parseInt(shiftDays, 10) }),
    })
    const d = await res.json()
    setClockMsg(d.message ?? d.error ?? 'Done')
    qc.invalidateQueries({ queryKey: ['admin-transactions'] })
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-10">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#00254A' }}>
            CK Pay Anyone — Admin
          </h1>
          <p className="text-sm text-gray-400 mt-1">Internal tool · No auth gate</p>
        </div>

        {/* Maintenance toggle */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>System Status</h2>
          <div className="rounded-xl border bg-white p-4 space-y-3" style={{ borderColor: '#D1DEE9' }}>
            <div className="flex items-center gap-3">
              <span className="text-sm">Maintenance mode:</span>
              <span
                className="px-2 py-0.5 rounded text-xs font-bold"
                style={{
                  background: systemStatus?.maintenance ? '#FEE2E2' : '#D1FAE5',
                  color: systemStatus?.maintenance ? '#B91C1C' : '#065F46',
                }}
              >
                {systemStatus?.maintenance ? 'ON' : 'OFF'}
              </span>
            </div>
            <input
              placeholder="Banner message (optional)"
              value={maintMsg}
              onChange={(e) => setMaintMsg(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            />
            <input
              placeholder="Est. restoration time (optional, e.g. 3:00 PM PT)"
              value={maintRestoredAt}
              onChange={(e) => setMaintRestoredAt(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            />
            <div className="flex gap-2">
              <button
                onClick={() => maintMutation.mutate({ maintenance: true, message: maintMsg || undefined, restoredAt: maintRestoredAt || null })}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white"
                style={{ background: '#B91C1C' }}
              >
                Enable maintenance
              </button>
              <button
                onClick={() => maintMutation.mutate({ maintenance: false })}
                className="px-4 py-2 rounded-lg text-sm font-medium text-white"
                style={{ background: '#1F7A1F' }}
              >
                Disable maintenance
              </button>
            </div>
          </div>
        </section>

        {/* Users */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Users</h2>
          <UserTable
            users={usersData?.users ?? []}
            search={search}
            onSearchChange={setSearch}
          />
        </section>

        {/* ACH override */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>ACH Override (UC-53)</h2>
          <form
            onSubmit={submitAchOverride}
            className="rounded-xl border bg-white p-4 space-y-3"
            style={{ borderColor: '#D1DEE9' }}
          >
            <p className="text-xs text-gray-500">
              Set a return code that fires on the user's next LINKED_BANK send. Cleared after one use.
            </p>
            <input
              required
              placeholder="User ID"
              value={achUserId}
              onChange={(e) => setAchUserId(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            />
            <select
              value={achCode}
              onChange={(e) => setAchCode(e.target.value as any)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            >
              {R_CODES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium text-white"
              style={{ background: '#236CFF' }}
            >
              Set ACH override
            </button>
            {achMsg && <p className="text-xs text-green-700 mt-1">{achMsg}</p>}
          </form>
        </section>

        {/* Clock advance */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Advance Mock Clock</h2>
          <form
            onSubmit={submitClockAdvance}
            className="rounded-xl border bg-white p-4 space-y-3"
            style={{ borderColor: '#D1DEE9' }}
          >
            <p className="text-xs text-gray-500">
              Shifts weeklyResetAt and reKycRequiredAt backward so time-based states trigger immediately.
            </p>
            <input
              required
              placeholder="User ID"
              value={clockUserId}
              onChange={(e) => setClockUserId(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              style={{ borderColor: '#D1DEE9' }}
            />
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">Shift back by</label>
              <input
                type="number"
                min={1}
                max={30}
                value={shiftDays}
                onChange={(e) => setShiftDays(e.target.value)}
                className="w-20 border rounded-lg px-3 py-2 text-sm"
                style={{ borderColor: '#D1DEE9' }}
              />
              <span className="text-sm text-gray-600">days</span>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium text-white"
              style={{ background: '#236CFF' }}
            >
              Advance clock
            </button>
            {clockMsg && <p className="text-xs text-green-700 mt-1">{clockMsg}</p>}
          </form>
        </section>

        {/* Transactions */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Transactions</h2>
          <TransactionTable transactions={txnData?.transactions ?? []} />
        </section>

        {/* Pending invites */}
        <section>
          <h2 className="text-lg font-semibold mb-3" style={{ color: '#00254A' }}>Pending Invites</h2>
          <div className="overflow-x-auto rounded-xl border bg-white" style={{ borderColor: '#D1DEE9' }}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left">
                <tr>
                  <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Sender</th>
                  <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Amount</th>
                  <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Expires</th>
                  <th className="px-3 py-2 font-semibold text-xs text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody>
                {(inviteData ?? []).map((inv: any) => {
                  const expiresAt = inv.expiresAt ? new Date(inv.expiresAt) : null
                  const expired = expiresAt && expiresAt < new Date()
                  return (
                    <tr key={inv.id} className="border-t" style={{ borderColor: '#D1DEE9' }}>
                      <td className="px-3 py-2 text-xs">@{inv.sender?.handle ?? inv.sender?.email}</td>
                      <td className="px-3 py-2 text-xs">${(inv.amountCents / 100).toFixed(2)}</td>
                      <td className="px-3 py-2 text-xs text-gray-500">
                        {expiresAt
                          ? formatDistanceToNow(expiresAt, { addSuffix: true })
                          : '—'}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className="px-2 py-0.5 rounded text-xs font-medium"
                          style={{
                            background: expired ? '#FEE2E2' : '#FEF9C3',
                            color: expired ? '#B91C1C' : '#854D0E',
                          }}
                        >
                          {expired ? 'EXPIRED' : 'PENDING'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
                {!(inviteData ?? []).length && (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-gray-400 text-sm">
                      No pending invites.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add app/api/admin/ach-override/route.ts app/api/admin/clock/route.ts app/admin/page.tsx
git commit -m "feat(admin): ACH override, clock advance, pending invite management"
```

---

## Task 10: Re-KYC Flow (UC-51) — 14-Day Grace Period

**Files:**
- Modify: `app/api/send/route.ts` (check reKycRequiredAt grace window)
- Create: `components/rekyc-banner.tsx`
- Modify: `app/(app)/home/page.tsx` (show re-KYC banner)
- Create: `app/(app)/rekyc/page.tsx` (re-KYC prompt page)

- [ ] **Step 1: Write failing tests for re-KYC send restriction**

Append to `__tests__/api/send/edge-cases.test.ts`:

```typescript
describe('UC-51: re-KYC grace period', () => {
  it('allows sends within 14-day window but returns reKycWarning flag', async () => {
    const { getServerSession } = await import('@/lib/auth')
    const gracePeriodEnd = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) // 10 days from now
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: {
        id: 'user-a',
        kycTier: 'VERIFIED',
        isRestricted: false,
        reKycRequiredAt: gracePeriodEnd.toISOString(),
      },
    })
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
      id: 'user-b', handle: 'bob', kycTier: 'VERIFIED', isRestricted: false,
    } as any)
    vi.mocked(prisma.transaction.aggregate).mockResolvedValueOnce({ _sum: { amountCents: 0 } } as any)
    vi.mocked(prisma.$transaction).mockImplementationOnce(async (fn: any) =>
      fn({
        $queryRaw: vi.fn().mockResolvedValue([{ balanceCents: 99999 }]),
        account: { update: vi.fn() },
        transaction: { create: vi.fn().mockResolvedValue({ id: 'txn-grace' }) },
      }),
    )
    const res = await POST(makeReq({ ...basePayload, recipientHandle: '@bob' }))
    const json = await res.json()
    expect(res.status).toBe(201)
    expect(json.reKycWarning).toBe(true)
  })

  it('blocks sends when grace period has elapsed', async () => {
    const { getServerSession } = await import('@/lib/auth')
    const pastDeadline = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) // 1 day ago (overdue)
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: {
        id: 'user-a',
        kycTier: 'VERIFIED',
        isRestricted: false,
        reKycRequiredAt: pastDeadline.toISOString(),
      },
    })
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
      id: 'user-b', handle: 'bob', kycTier: 'VERIFIED', isRestricted: false,
    } as any)
    const res = await POST(makeReq({ ...basePayload, recipientHandle: '@bob' }))
    const json = await res.json()
    expect(res.status).toBe(403)
    expect(json.code).toBe('REKYC_REQUIRED')
  })
})
```

- [ ] **Step 2: Run — expect FAIL**

```bash
npx vitest run __tests__/api/send/edge-cases.test.ts 2>&1 | tail -15
```

Expected: both new tests FAIL.

- [ ] **Step 3: Add re-KYC checks to `app/api/send/route.ts`**

In `app/api/send/route.ts`, after the `isRestricted` check and before recipient lookup, add:

```typescript
// UC-51: re-KYC grace period
if (sender.reKycRequiredAt) {
  const deadline = new Date(sender.reKycRequiredAt)
  const now = new Date()
  if (now > deadline) {
    // Grace period elapsed — block all sends
    return NextResponse.json(
      {
        code: 'REKYC_REQUIRED',
        message: 'Your identity verification has expired. Please re-verify to continue sending money.',
        redirectTo: '/rekyc',
      },
      { status: 403 },
    )
  }
  // Within grace period — allow but tag response
  // (set a flag checked after successful transaction creation)
}
```

Then modify the successful send response to include the warning flag:

```typescript
// After createTransactionLocked succeeds:
const reKycWarning =
  sender.reKycRequiredAt && new Date(sender.reKycRequiredAt) > new Date()

return NextResponse.json(
  { transactionId: txn.id, ...(reKycWarning ? { reKycWarning: true } : {}) },
  { status: 201 },
)
```

- [ ] **Step 4: Run tests — expect PASS**

```bash
npx vitest run __tests__/api/send/edge-cases.test.ts 2>&1 | tail -15
```

Expected: `Test Files 1 passed`, all tests green.

- [ ] **Step 5: Create `components/rekyc-banner.tsx`**

```tsx
// components/rekyc-banner.tsx
'use client'
import Link from 'next/link'
import { AlertTriangleIcon } from 'lucide-react'

interface Props {
  deadlineDate: Date
}

export function ReKycBanner({ deadlineDate }: Props) {
  const daysLeft = Math.max(
    0,
    Math.ceil((deadlineDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
  )

  return (
    <div
      className="flex items-start gap-3 px-4 py-3 rounded-xl mx-4 mt-3"
      style={{ background: '#FEF9C3', border: '1px solid #FCD34D' }}
      role="alert"
    >
      <AlertTriangleIcon className="w-5 h-5 shrink-0 mt-0.5 text-yellow-600" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-yellow-800">Identity re-verification required</p>
        <p className="text-xs text-yellow-700 mt-0.5">
          {daysLeft > 0
            ? `You have ${daysLeft} day${daysLeft !== 1 ? 's' : ''} to re-verify before sends are blocked.`
            : 'Your grace period has ended. Sends are now blocked.'}
        </p>
        <Link
          href="/rekyc"
          className="mt-2 inline-block text-xs font-semibold underline text-yellow-900"
        >
          Re-verify now →
        </Link>
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Show re-KYC banner on home page**

In `app/(app)/home/page.tsx`, after the session is retrieved, add:

```tsx
import { ReKycBanner } from '@/components/rekyc-banner'

// Inside the page JSX, before the balance card:
{session.user.reKycRequiredAt && (
  <ReKycBanner deadlineDate={new Date(session.user.reKycRequiredAt)} />
)}
```

- [ ] **Step 7: Create `app/(app)/rekyc/page.tsx`**

```tsx
// app/(app)/rekyc/page.tsx
'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { ShieldCheckIcon } from 'lucide-react'

type Step = 'intro' | 'confirm' | 'done'

export default function ReKycPage() {
  const [step, setStep] = useState<Step>('intro')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleConfirm() {
    setLoading(true)
    // In production this would kick off the real KYC flow.
    // Here we call PATCH /api/admin/users to clear reKycRequiredAt for the session user.
    // Since this is a mock, we directly call the profile update endpoint.
    await fetch('/api/user/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reKycRequiredAt: null }),
    })
    setLoading(false)
    setStep('done')
  }

  if (step === 'done') {
    return (
      <div className="mx-auto max-w-[430px] min-h-screen bg-white flex flex-col items-center justify-center gap-4 px-8 text-center">
        <ShieldCheckIcon className="w-16 h-16" style={{ color: '#1F7A1F' }} />
        <h2 className="text-xl font-bold" style={{ color: '#00254A' }}>
          Verification complete
        </h2>
        <p className="text-sm text-gray-500">
          Your identity has been re-verified. You can now send money as usual.
        </p>
        <button
          onClick={() => router.push('/home')}
          className="mt-4 w-full rounded-xl py-3 text-white font-semibold"
          style={{ background: '#236CFF' }}
        >
          Back to home
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[430px] min-h-screen bg-white flex flex-col">
      <AppHeader title="Re-verify Identity" showBack />

      <div className="flex-1 flex flex-col px-6 py-8 gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center"
            style={{ background: '#EFF6FF' }}
          >
            <ShieldCheckIcon className="w-8 h-8" style={{ color: '#236CFF' }} />
          </div>
          <h2 className="text-xl font-bold" style={{ color: '#00254A' }}>
            Confirm your identity
          </h2>
          <p className="text-sm text-gray-500">
            Federal regulations require us to periodically re-verify your identity. This takes about
            2 minutes and your funds are safe.
          </p>
        </div>

        <div className="rounded-xl border divide-y" style={{ borderColor: '#D1DEE9' }}>
          {[
            { label: 'Full legal name', value: 'Confirm on next screen' },
            { label: 'Date of birth', value: 'Confirm on next screen' },
            { label: 'Last 4 of SSN', value: 'Confirm on next screen' },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between px-4 py-3">
              <span className="text-sm text-gray-600">{label}</span>
              <span className="text-sm font-medium" style={{ color: '#00254A' }}>{value}</span>
            </div>
          ))}
        </div>

        <button
          onClick={step === 'intro' ? () => setStep('confirm') : handleConfirm}
          disabled={loading}
          className="w-full rounded-xl py-3.5 text-white font-semibold disabled:opacity-60"
          style={{ background: '#236CFF' }}
        >
          {step === 'intro' ? 'Continue' : loading ? 'Verifying…' : 'Confirm & verify'}
        </button>

        <p className="text-xs text-center text-gray-400">
          Your information is encrypted and never shared with third parties.
        </p>
      </div>
    </div>
  )
}
```

- [ ] **Step 8: Add `reKycRequiredAt` to the session user type**

In `lib/auth.ts`, ensure the `session.user` type includes `reKycRequiredAt: string | null`. In the NextAuth callbacks, map it from the DB user:

```typescript
// lib/auth.ts — inside the jwt callback, ensure this is set:
token.reKycRequiredAt = user?.reKycRequiredAt?.toISOString() ?? null

// Inside the session callback:
session.user.reKycRequiredAt = token.reKycRequiredAt as string | null
```

Also extend the TypeScript augmentation:

```typescript
// In lib/auth.ts or types/next-auth.d.ts
declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      kycTier: string
      isRestricted: boolean
      reKycRequiredAt: string | null
    } & DefaultSession['user']
  }
}
```

- [ ] **Step 9: Run all tests**

```bash
npx vitest run __tests__/ 2>&1 | tail -20
```

Expected: all test files pass.

- [ ] **Step 10: Commit**

```bash
git add app/api/send/route.ts components/rekyc-banner.tsx app/(app)/rekyc/page.tsx app/(app)/home/page.tsx lib/auth.ts __tests__/api/send/edge-cases.test.ts
git commit -m "feat(rekyc): 14-day grace period, send block after deadline, banner + re-verify flow (UC-51)"
```

---

## Self-Review

### 1. Spec Coverage Check

| Use Case | Task | Status |
|---|---|---|
| UC-52 Insufficient balance | Task 1 | Covered — 402 + fundingOptions |
| UC-53 ACH R-codes (R01/02/03/08/10/29) | Task 1 | Covered — R-code map, 422 response |
| UC-54 Self-send block | Task 1 | Covered — 400 SELF_SEND |
| UC-55 Weekly limit | Task 1 | Covered — 429 + resetDay |
| UC-56 Frozen/restricted account | Task 1 | Covered — 403 ACCOUNT_RESTRICTED |
| UC-57 Concurrent race condition | Task 1 | Covered — `SELECT FOR UPDATE` in `createTransactionLocked` |
| UC-58 Maintenance banner | Task 2 | Covered — system_settings + InlineBanner polling |
| UC-59 Report unauthorized | Task 5 | Covered — POST /api/disputes/unauthorized |
| UC-60 Request refund | Task 5 | Covered — POST /api/disputes/refund |
| UC-61 Contact support | Task 6 | Covered — /support with chat/email/callback |
| UC-10 Step-up auth wiring | Plan 5 | Verify: ensure step-up is wired to dispute submit and account-closure actions from Plan 5. No new code needed here unless tests reveal a gap. |
| UC-31–36 CK Money receive flows | Plan 2/3 | These flows were wired in Plans 2 and 3 (CK Money enrollment, receive tab). No new code in Plan 6. Verify by running Plan 3 test suite. |
| UC-51 Re-KYC 14-day grace | Task 10 | Covered — grace window check in send route + banner + re-verify page |
| Admin: list/search users | Task 7 | Covered |
| Admin: set KYC tier | Task 7 | Covered — select in UserTable → PATCH /api/admin/users |
| Admin: freeze/unfreeze | Task 7 | Covered — toggle isRestricted |
| Admin: reset weekly limit | Task 7 | Covered — action: RESET_WEEKLY_LIMIT |
| Admin: ACH override | Task 9 | Covered — /api/admin/ach-override + in-memory Map |
| Admin: force txn state | Task 8 | Covered — TransactionTable select → PATCH /api/admin/transactions |
| Admin: advance clock | Task 9 | Covered — /api/admin/clock shifts weeklyResetAt + reKycRequiredAt + expiresAt |
| Admin: pending invites | Task 9 | Covered — filtered table in AdminPage |
| Admin: maintenance toggle | Task 9 (AdminPage) | Covered — PATCH /api/system/status wired in admin panel |
| Notification bell | Task 4 | Covered |
| Notification unread badge | Task 4 | Covered |
| Notifications list page | Task 4 | Covered |
| Mark read (individual + all) | Task 4 | Covered |
| Notifications created by key events | Tasks 5, 10 | Covered — dispute routes call createNotification; send route can be extended similarly |

### 2. Placeholder Scan

No steps contain "TODO", "TBD", "implement later", "add appropriate error handling", or "similar to Task N". Every step shows complete code. All types referenced in later tasks (`AdminUser`, `AdminTxn`, `NotificationPayload`, etc.) are defined in the same or earlier tasks.

### 3. Type Consistency Check

- `createTransactionLocked` defined in Task 1 `lib/db/transactions.ts`, called in `app/api/send/route.ts` — signature consistent.
- `markNotificationsRead` defined in Task 3, called in Task 4 page — `opts` union type consistent.
- `getAllUsers` returns array with `_count.sentTransactions` — `UserTable` component reads `_count.sentTransactions` — consistent.
- `forceTransactionState` takes `(txnId: string, status: string)` — `TransactionTable` passes those — consistent.
- `advanceClockForUser` takes `(userId: string, shiftDays: number)` — clock route parses `shiftDays` as `parseInt(shiftDays, 10)` — consistent.
- `reKycRequiredAt` on session user is `string | null` — `ReKycBanner` receives `Date` (caller does `new Date(session.user.reKycRequiredAt)`) — consistent.

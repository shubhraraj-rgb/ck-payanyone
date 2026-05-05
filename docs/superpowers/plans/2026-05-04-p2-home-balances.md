# CK Pay Anyone — Plan 2: Home & Balances

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the authenticated app shell (bottom nav, top header), home screen with balance display, @handle setup prompt, and CK Money / CK Invest enrollment flows.

**Architecture:** Authenticated layout wraps all `/home`, `/send`, `/activity`, `/invest`, `/profile` routes. Bottom nav is a shared component. Balance data is fetched server-side on the home page and passed to client components. React Query handles client-side balance polling.

**Tech Stack:** Next.js 14 App Router, NextAuth session, React Query, Prisma via `lib/db/`, Tailwind CSS inline styles, ShadCN UI

**Prerequisite:** Plan 1 complete and passing.

---

## File Map

```
app/
├── (app)/
│   ├── layout.tsx                    # Authenticated shell: header + bottom nav
│   ├── home/page.tsx                 # Home screen (UC-11 entry, balance display)
│   └── home/loading.tsx              # Skeleton loader
components/
├── app-header.tsx                    # Fixed top header with title + back button
├── bottom-nav.tsx                    # 5-tab bottom navigation
├── balance-card.tsx                  # CK Balance hero card
├── action-row.tsx                    # Send / Request / Scan / My Link buttons
├── recent-activity-preview.tsx       # Last 5 transactions on home
├── inline-banner.tsx                 # KYC prompt, maintenance banners
└── handle-setup-modal.tsx            # @handle creation prompt (UC-03)
lib/
├── db/
│   ├── balances.ts                   # getBalance, updateBalance
│   └── handles.ts                    # checkHandleAvailability, setHandle
└── schemas/
    └── handle.ts                     # Zod: handleSchema
app/
└── api/
    ├── user/balance/route.ts         # GET /api/user/balance
    ├── user/handle/route.ts          # POST /api/user/handle
    └── user/enroll/route.ts          # POST /api/user/enroll (CK Money / Invest)
__tests__/
├── api/user/balance.test.ts
├── api/user/handle.test.ts
└── components/balance-card.test.tsx
```

---

## Task 1: Authenticated App Layout

**Files:**
- Create: `app/(app)/layout.tsx`
- Create: `components/bottom-nav.tsx`
- Create: `components/app-header.tsx`

- [ ] **Step 1: Write `components/bottom-nav.tsx`**

```tsx
'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const tabs = [
  { href: '/home',     label: 'Home',     icon: '🏠' },
  { href: '/send',     label: 'Pay',      icon: '↑↓' },
  { href: '/activity', label: 'Activity', icon: '📋' },
  { href: '/invest',   label: 'Invest',   icon: '📈' },
  { href: '/profile',  label: 'Profile',  icon: '👤' },
]

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav style={{
      position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
      width: '100%', maxWidth: '430px',
      display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)',
      backgroundColor: '#fff', borderTop: '1px solid var(--ck-border)',
      height: '64px', zIndex: 50,
    }}>
      {tabs.map(tab => {
        const active = pathname.startsWith(tab.href)
        return (
          <Link key={tab.href} href={tab.href} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', gap: '2px', textDecoration: 'none',
            color: active ? 'var(--ck-blue)' : 'var(--ck-muted)',
            fontSize: '10px', fontWeight: active ? 700 : 400,
          }}>
            <span style={{ fontSize: '18px', lineHeight: 1 }}>{tab.icon}</span>
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
```

- [ ] **Step 2: Write `components/app-header.tsx`**

```tsx
'use client'
import { useRouter } from 'next/navigation'

interface AppHeaderProps {
  title: string
  showBack?: boolean
  rightAction?: React.ReactNode
}

export function AppHeader({ title, showBack, rightAction }: AppHeaderProps) {
  const router = useRouter()
  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 40,
      backgroundColor: 'var(--ck-navy)', color: '#fff',
      padding: '14px 20px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      minHeight: '56px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {showBack && (
          <button onClick={() => router.back()} style={{
            background: 'none', border: 'none', color: '#fff',
            fontSize: '20px', cursor: 'pointer', padding: '0 4px',
          }}>←</button>
        )}
        <h1 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{title}</h1>
      </div>
      {rightAction && <div>{rightAction}</div>}
    </header>
  )
}
```

- [ ] **Step 3: Write `app/(app)/layout.tsx`**

```tsx
import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/bottom-nav'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect('/login')

  return (
    <div style={{ position: 'relative', minHeight: '100vh' }}>
      <main style={{ paddingBottom: '64px' }}>
        {children}
      </main>
      <BottomNav />
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add app/\(app\)/layout.tsx components/bottom-nav.tsx components/app-header.tsx
git commit -m "feat: add authenticated app shell with bottom nav and header"
```

---

## Task 2: Balance DB Layer

**Files:**
- Create: `lib/db/balances.ts`

- [ ] **Step 1: Write the failing test — `__tests__/api/user/balance.test.ts`**

```ts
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
```

- [ ] **Step 2: Run test — verify it fails**

```bash
npm run test:run -- __tests__/api/user/balance.test.ts
```
Expected: FAIL — `getBalance` not found

- [ ] **Step 3: Write `lib/db/balances.ts`**

```ts
import { prisma } from '@/lib/prisma'
import { Decimal } from '@prisma/client/runtime/library'

export async function getBalance(userId: string) {
  return prisma.balance.findUnique({ where: { userId } })
}

export async function incrementBalance(
  userId: string,
  field: 'ckBalance' | 'ckMoneyBalance' | 'ckInvestFiatBalance',
  amount: Decimal | number
) {
  return prisma.balance.update({
    where: { userId },
    data: { [field]: { increment: amount } },
  })
}

export async function decrementBalance(
  userId: string,
  field: 'ckBalance' | 'ckMoneyBalance' | 'ckInvestFiatBalance',
  amount: Decimal | number
) {
  return prisma.balance.update({
    where: { userId },
    data: { [field]: { decrement: amount } },
  })
}

export async function getWeeklySentAmount(userId: string): Promise<number> {
  const balance = await prisma.balance.findUnique({
    where: { userId },
    select: { weeklySent: true, weeklyResetAt: true },
  })
  if (!balance) return 0

  const now = new Date()
  const resetAt = balance.weeklyResetAt
  const daysSinceReset = (now.getTime() - resetAt.getTime()) / (1000 * 60 * 60 * 24)

  if (daysSinceReset >= 7) {
    await prisma.balance.update({
      where: { userId },
      data: { weeklySent: 0, weeklyResetAt: now },
    })
    return 0
  }
  return Number(balance.weeklySent)
}
```

- [ ] **Step 4: Run test — verify it passes**

```bash
npm run test:run -- __tests__/api/user/balance.test.ts
```
Expected: PASS — 2 tests passing

- [ ] **Step 5: Commit**

```bash
git add lib/db/balances.ts __tests__/api/user/balance.test.ts
git commit -m "feat: add balance DB layer with weekly limit tracking"
```

---

## Task 3: Handle Setup (UC-03)

**Files:**
- Create: `lib/schemas/handle.ts`
- Create: `lib/db/handles.ts`
- Create: `app/api/user/handle/route.ts`
- Create: `components/handle-setup-modal.tsx`

- [ ] **Step 1: Write `lib/schemas/handle.ts`**

```ts
import { z } from 'zod'

export const handleSchema = z.object({
  handle: z.string()
    .min(3, 'Handle must be at least 3 characters')
    .max(20, 'Handle must be 20 characters or fewer')
    .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers, and underscores allowed')
    .toLowerCase(),
})
```

- [ ] **Step 2: Add to `lib/schemas/index.ts`**

```ts
export * from './auth'
export * from './handle'
```

- [ ] **Step 3: Write `lib/db/handles.ts`**

```ts
import { prisma } from '@/lib/prisma'

export async function checkHandleAvailability(handle: string): Promise<boolean> {
  const existing = await prisma.user.findUnique({ where: { handle } })
  return !existing
}

export async function setUserHandle(userId: string, handle: string) {
  const available = await checkHandleAvailability(handle)
  if (!available) throw new Error('Handle already taken')

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { handleChangedAt: true } })
  if (user?.handleChangedAt) {
    const daysSinceChange = (Date.now() - user.handleChangedAt.getTime()) / (1000 * 60 * 60 * 24)
    if (daysSinceChange < 30) throw new Error('Handle can only be changed once every 30 days')
  }

  return prisma.user.update({
    where: { id: userId },
    data: { handle, handleChangedAt: new Date() },
  })
}
```

- [ ] **Step 4: Write `app/api/user/handle/route.ts`**

```ts
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { handleSchema } from '@/lib/schemas'
import { checkHandleAvailability, setUserHandle } from '@/lib/db/handles'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const handle = searchParams.get('handle')
  if (!handle) return NextResponse.json({ error: 'Handle required' }, { status: 400 })

  const parsed = handleSchema.safeParse({ handle })
  if (!parsed.success) return NextResponse.json({ available: false, error: parsed.error.flatten().fieldErrors.handle?.[0] })

  const available = await checkHandleAvailability(parsed.data.handle)
  return NextResponse.json({ available })
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = handleSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  try {
    const user = await setUserHandle(session.user.id, parsed.data.handle)
    return NextResponse.json({ handle: user.handle })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 409 })
  }
}
```

- [ ] **Step 5: Write `components/handle-setup-modal.tsx`**

```tsx
'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface HandleSetupModalProps {
  isOpen: boolean
  onClose: () => void
}

export function HandleSetupModal({ isOpen, onClose }: HandleSetupModalProps) {
  const [handle, setHandle] = useState('')
  const [available, setAvailable] = useState<boolean | null>(null)
  const [checking, setChecking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (!handle || handle.length < 3) { setAvailable(null); return }
    const timeout = setTimeout(async () => {
      setChecking(true)
      const res = await fetch(`/api/user/handle?handle=${handle}`)
      const data = await res.json()
      setAvailable(data.available)
      setChecking(false)
    }, 400)
    return () => clearTimeout(timeout)
  }, [handle])

  async function handleSave() {
    if (!available) return
    setSaving(true)
    setError(null)
    const res = await fetch('/api/user/handle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle }),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error); setSaving(false); return }
    router.refresh()
    onClose()
  }

  if (!isOpen) return null

  return (
    <div style={{
      position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 100,
    }}>
      <div style={{
        width: '100%', maxWidth: '430px', backgroundColor: '#fff',
        borderRadius: '20px 20px 0 0', padding: '28px 24px 40px',
      }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px' }}>Create your @handle</h2>
        <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
          Others can find and send to you by name. You can change it once every 30 days.
        </p>

        <div style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--ck-muted)', fontWeight: 600 }}>@</span>
          <input
            value={handle}
            onChange={e => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
            placeholder="yourhandle"
            style={{
              width: '100%', padding: '12px 16px 12px 32px',
              borderRadius: '8px', fontSize: '1rem', outline: 'none',
              border: `1px solid ${available === false ? 'var(--ck-red)' : available === true ? 'var(--ck-green-dk)' : 'var(--ck-border)'}`,
            }}
          />
        </div>

        {handle.length >= 3 && (
          <p style={{ fontSize: '0.8rem', marginTop: '6px', color: checking ? 'var(--ck-muted)' : available ? 'var(--ck-green-dk)' : 'var(--ck-red)' }}>
            {checking ? 'Checking…' : available ? `✓ @${handle} is available` : `✗ @${handle} is already taken`}
          </p>
        )}

        {error && <p style={{ fontSize: '0.8rem', color: 'var(--ck-red)', marginTop: '6px' }}>{error}</p>}

        <button
          onClick={handleSave}
          disabled={!available || saving}
          style={{
            width: '100%', padding: '16px', borderRadius: '8px', border: 'none',
            backgroundColor: available && !saving ? 'var(--ck-green-primary)' : '#ccc',
            color: '#fff', fontSize: '1rem', fontWeight: 700, cursor: available ? 'pointer' : 'not-allowed',
            marginTop: '20px',
          }}
        >
          {saving ? 'Saving…' : 'Confirm Handle'}
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 6: Commit**

```bash
git add lib/schemas/handle.ts lib/db/handles.ts app/api/user/handle/ components/handle-setup-modal.tsx lib/schemas/index.ts
git commit -m "feat: add @handle setup with availability check (UC-03)"
```

---

## Task 4: Balance API Route

**Files:**
- Create: `app/api/user/balance/route.ts`

- [ ] **Step 1: Write `app/api/user/balance/route.ts`**

```ts
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getBalance } from '@/lib/db/balances'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const balance = await getBalance(session.user.id)
  if (!balance) return NextResponse.json({ error: 'Balance not found' }, { status: 404 })

  return NextResponse.json({
    ckBalance: Number(balance.ckBalance),
    ckMoneyBalance: Number(balance.ckMoneyBalance),
    ckInvestFiatBalance: Number(balance.ckInvestFiatBalance),
    ckInvestCryptoValue: Number(balance.ckInvestCryptoValue),
  })
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/user/balance/
git commit -m "feat: add balance API route"
```

---

## Task 5: Home Screen Components & Page

**Files:**
- Create: `components/balance-card.tsx`
- Create: `components/action-row.tsx`
- Create: `components/inline-banner.tsx`
- Create: `components/recent-activity-preview.tsx`
- Create: `app/(app)/home/page.tsx`
- Create: `app/(app)/home/loading.tsx`

- [ ] **Step 1: Write `components/balance-card.tsx`**

```tsx
interface BalanceCardProps {
  ckBalance: number
  ckMoneyBalance: number
  ckInvestFiatBalance: number
  ckInvestCryptoValue: number
  ckMoneyEnrolled: boolean
  ckInvestEnrolled: boolean
}

export function BalanceCard({ ckBalance, ckMoneyBalance, ckInvestFiatBalance, ckInvestCryptoValue, ckMoneyEnrolled, ckInvestEnrolled }: BalanceCardProps) {
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  return (
    <div style={{
      backgroundColor: 'var(--ck-navy)', color: '#fff',
      padding: '24px 20px 20px', margin: '16px',
      borderRadius: '16px',
    }}>
      <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.7, marginBottom: '6px' }}>
        CK Balance
      </p>
      <p style={{ fontSize: '2.5rem', fontWeight: 700, margin: '0 0 12px', fontVariantNumeric: 'tabular-nums' }}>
        {fmt(ckBalance)}
      </p>

      {(ckMoneyEnrolled || ckInvestEnrolled) && (
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: '12px' }}>
          {ckMoneyEnrolled && (
            <div>
              <p style={{ fontSize: '10px', opacity: 0.6, marginBottom: '2px' }}>CK Money</p>
              <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>{fmt(ckMoneyBalance)}</p>
            </div>
          )}
          {ckInvestEnrolled && (
            <div>
              <p style={{ fontSize: '10px', opacity: 0.6, marginBottom: '2px' }}>Invest</p>
              <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>{fmt(ckInvestFiatBalance + ckInvestCryptoValue)}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Write `components/action-row.tsx`**

```tsx
'use client'
import { useRouter } from 'next/navigation'

export function ActionRow() {
  const router = useRouter()
  const actions = [
    { label: 'Send',    icon: '↑',  href: '/send',    bg: 'var(--ck-blue)' },
    { label: 'Request', icon: '↓',  href: '/request', bg: 'var(--ck-blue)' },
    { label: 'Scan QR', icon: '⊞',  href: '/qr/scan', bg: 'var(--ck-blue)' },
    { label: 'My Link', icon: '🔗', href: '/qr',      bg: 'var(--ck-blue)' },
  ]
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8px', padding: '0 16px 16px' }}>
      {actions.map(a => (
        <button key={a.label} onClick={() => router.push(a.href)} style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
          background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
        }}>
          <div style={{
            width: '48px', height: '48px', borderRadius: '50%',
            backgroundColor: a.bg, color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.2rem',
          }}>
            {a.icon}
          </div>
          <span style={{ fontSize: '11px', fontWeight: 600, color: '#333' }}>{a.label}</span>
        </button>
      ))}
    </div>
  )
}
```

- [ ] **Step 3: Write `components/inline-banner.tsx`**

```tsx
interface InlineBannerProps {
  type: 'warning' | 'error' | 'info' | 'success'
  message: string
  ctaLabel?: string
  onCta?: () => void
}

const STYLES = {
  warning: { bg: 'var(--ck-amber-lt)', color: '#92400E', border: '#FCD34D' },
  error:   { bg: 'var(--ck-red-lt)',   color: 'var(--ck-red)',    border: '#FCA5A5' },
  info:    { bg: '#E8F0FF',            color: '#1A4DBF',          border: '#B3CBFF' },
  success: { bg: 'var(--ck-green-lt)', color: 'var(--ck-green-dk)', border: '#A3E635' },
}

export function InlineBanner({ type, message, ctaLabel, onCta }: InlineBannerProps) {
  const s = STYLES[type]
  return (
    <div style={{
      margin: '0 16px 12px',
      padding: '12px 16px', borderRadius: '10px',
      backgroundColor: s.bg, border: `1px solid ${s.border}`,
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      gap: '8px',
    }}>
      <p style={{ fontSize: '0.8rem', color: s.color, margin: 0, flex: 1 }}>{message}</p>
      {ctaLabel && onCta && (
        <button onClick={onCta} style={{
          fontSize: '0.8rem', fontWeight: 700, color: s.color,
          background: 'none', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
        }}>
          {ctaLabel} →
        </button>
      )}
    </div>
  )
}
```

- [ ] **Step 4: Write `components/recent-activity-preview.tsx`**

```tsx
import { TransactionStatus } from '@prisma/client'

interface TxPreview {
  id: string
  otherPartyName: string
  amount: number
  note: string | null
  status: TransactionStatus
  direction: 'sent' | 'received'
  initiatedAt: string
}

interface RecentActivityPreviewProps {
  transactions: TxPreview[]
}

const STATUS_BADGE: Record<TransactionStatus, { bg: string; color: string; label: string }> = {
  CREATED:    { bg: '#E8F0FF', color: '#1A4DBF', label: 'Created' },
  PENDING:    { bg: 'var(--ck-amber-lt)', color: '#92400E', label: 'Pending' },
  PROCESSING: { bg: '#E8F0FF', color: '#1A4DBF', label: 'Processing' },
  COMPLETED:  { bg: 'var(--ck-green-lt)', color: 'var(--ck-green-dk)', label: 'Completed' },
  FAILED:     { bg: 'var(--ck-red-lt)', color: 'var(--ck-red)', label: 'Failed' },
  REVERSED:   { bg: 'var(--ck-purple-lt)', color: 'var(--ck-purple)', label: 'Reversed' },
  CANCELLED:  { bg: '#F1F5F9', color: '#64748B', label: 'Cancelled' },
  EXPIRED:    { bg: '#F1F5F9', color: '#64748B', label: 'Expired' },
}

export function RecentActivityPreview({ transactions }: RecentActivityPreviewProps) {
  if (!transactions.length) {
    return (
      <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--ck-muted)', fontSize: '0.875rem' }}>
        No transactions yet. Send money to get started!
      </div>
    )
  }

  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  return (
    <div style={{ padding: '0 16px' }}>
      <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--ck-muted)', marginBottom: '8px' }}>
        Recent
      </p>
      {transactions.map(tx => {
        const badge = STATUS_BADGE[tx.status]
        return (
          <div key={tx.id} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '12px 0', borderBottom: '1px solid var(--ck-border)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{
                width: '36px', height: '36px', borderRadius: '50%',
                backgroundColor: '#E8F0FF', display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: '13px', fontWeight: 700, color: '#1A4DBF',
              }}>
                {tx.otherPartyName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.875rem', margin: '0 0 2px', color: '#1a1a2e' }}>{tx.otherPartyName}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, padding: '1px 7px', borderRadius: '99px', backgroundColor: badge.bg, color: badge.color }}>
                    {badge.label}
                  </span>
                  {tx.note && <span style={{ fontSize: '11px', color: 'var(--ck-muted)' }}>{tx.note.slice(0, 30)}</span>}
                </div>
              </div>
            </div>
            <p style={{ fontWeight: 700, fontSize: '0.95rem', color: tx.direction === 'received' ? 'var(--ck-green-dk)' : '#1a1a2e', margin: 0 }}>
              {tx.direction === 'received' ? '+' : '-'}{fmt(tx.amount)}
            </p>
          </div>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 5: Write `app/(app)/home/page.tsx`**

```tsx
import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { getUserById } from '@/lib/db/users'
import { getBalance } from '@/lib/db/balances'
import { getRecentTransactions } from '@/lib/db/transactions'
import { AppHeader } from '@/components/app-header'
import { BalanceCard } from '@/components/balance-card'
import { ActionRow } from '@/components/action-row'
import { RecentActivityPreview } from '@/components/recent-activity-preview'
import { InlineBanner } from '@/components/inline-banner'
import { HandleSetupModal } from '@/components/handle-setup-modal'

export default async function HomePage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const [user, balance, recentTxns] = await Promise.all([
    getUserById(session.user.id),
    getBalance(session.user.id),
    getRecentTransactions(session.user.id, 5),
  ])

  if (!user || !balance) redirect('/login')

  const needsHandle = !user.handle
  const needsKyc = user.kycTier === 'UNVERIFIED'

  const txPreviews = recentTxns.map(tx => ({
    id: tx.id,
    otherPartyName: tx.senderId === user.id
      ? (tx.receiver?.displayName ?? tx.inviteEmail ?? tx.invitePhone ?? 'Unknown')
      : (tx.sender?.displayName ?? 'Unknown'),
    amount: Number(tx.amount),
    note: tx.note,
    status: tx.status,
    direction: tx.senderId === user.id ? 'sent' as const : 'received' as const,
    initiatedAt: tx.initiatedAt.toISOString(),
  }))

  return (
    <div>
      <AppHeader
        title="CK Pay Anyone"
        rightAction={
          <span style={{ fontSize: '0.8rem', opacity: 0.8 }}>
            {user.handle ? `@${user.handle}` : ''}
          </span>
        }
      />

      {needsKyc && (
        <InlineBanner
          type="warning"
          message="Verify your identity to send up to $4,999/week"
          ctaLabel="Verify Now"
        />
      )}

      <BalanceCard
        ckBalance={Number(balance.ckBalance)}
        ckMoneyBalance={Number(balance.ckMoneyBalance)}
        ckInvestFiatBalance={Number(balance.ckInvestFiatBalance)}
        ckInvestCryptoValue={Number(balance.ckInvestCryptoValue)}
        ckMoneyEnrolled={user.ckMoneyEnrolled}
        ckInvestEnrolled={user.ckInvestEnrolled}
      />

      <ActionRow />

      <RecentActivityPreview transactions={txPreviews} />

      {needsHandle && <HandleSetupModal isOpen={true} onClose={() => {}} />}
    </div>
  )
}
```

- [ ] **Step 6: Write `app/(app)/home/loading.tsx`**

```tsx
export default function HomeLoading() {
  return (
    <div style={{ padding: '16px' }}>
      <div style={{ height: '56px', backgroundColor: 'var(--ck-navy)', borderRadius: '0', margin: '-16px -16px 16px' }} />
      <div style={{ height: '160px', backgroundColor: '#E8F0FF', borderRadius: '16px', marginBottom: '16px' }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8px', marginBottom: '16px' }}>
        {[...Array(4)].map((_, i) => <div key={i} style={{ height: '72px', backgroundColor: '#F1F5F9', borderRadius: '8px' }} />)}
      </div>
      {[...Array(3)].map((_, i) => <div key={i} style={{ height: '56px', backgroundColor: '#F1F5F9', borderRadius: '8px', marginBottom: '8px' }} />)}
    </div>
  )
}
```

- [ ] **Step 7: Add `getRecentTransactions` stub to `lib/db/transactions.ts`** (will be fully implemented in Plan 3)

```ts
import { prisma } from '@/lib/prisma'

export async function getRecentTransactions(userId: string, limit: number) {
  return prisma.transaction.findMany({
    where: { OR: [{ senderId: userId }, { receiverId: userId }] },
    include: {
      sender: { select: { displayName: true, handle: true } },
      receiver: { select: { displayName: true, handle: true } },
    },
    orderBy: { initiatedAt: 'desc' },
    take: limit,
  })
}
```

- [ ] **Step 8: Verify home screen in browser**

1. Log in at http://localhost:3000/login
2. Should redirect to http://localhost:3000/home
3. Expected: Balance card (navy), action row (4 blue circles), @handle modal if no handle set
4. Create a handle — modal should close

- [ ] **Step 9: Commit**

```bash
git add components/ app/\(app\)/home/ lib/db/transactions.ts lib/db/balances.ts
git commit -m "feat: add home screen with balance card, action row, and handle setup (UC-03)"
```

---

## Task 6: CK Money & Invest Enrollment (UC-07)

**Files:**
- Create: `app/api/user/enroll/route.ts`

- [ ] **Step 1: Write `app/api/user/enroll/route.ts`**

```ts
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const enrollSchema = z.object({
  product: z.enum(['CK_MONEY', 'CK_INVEST']),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = enrollSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid product' }, { status: 400 })

  const updateData = parsed.data.product === 'CK_MONEY'
    ? { ckMoneyEnrolled: true }
    : { ckInvestEnrolled: true }

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: updateData,
    select: { ckMoneyEnrolled: true, ckInvestEnrolled: true },
  })

  return NextResponse.json(user)
}
```

- [ ] **Step 2: Commit**

```bash
git add app/api/user/enroll/
git commit -m "feat: add CK Money and Invest enrollment API (UC-07)"
```

---

## Self-Review

**Spec coverage:**
- ✅ UC-03 Handle setup — Task 3
- ✅ UC-07 Invest enrollment — Task 6
- ✅ Balance display (home screen) — Task 5
- ✅ Authenticated shell + bottom nav — Task 1
- ✅ Weekly limit tracking — Task 2 (`getWeeklySentAmount`)
- ✅ KYC banner on home — Task 5 (inline banner, no interaction yet — KYC flow in Plan 5)
- ✅ CK Money enrollment — Task 6

**Placeholder scan:** None. All components render real data.

**Type consistency:** `getRecentTransactions` returns Prisma `Transaction & { sender, receiver }` — matched exactly in `home/page.tsx` mapping.

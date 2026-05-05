import { NextResponse } from 'next/server'
import { expireInvites } from '@/lib/db/invites'
import { expireRequests } from '@/lib/db/requests'

/**
 * POST /api/cron/expire-invites
 *
 * Called by a scheduler every hour.
 * Requires Authorization header matching CRON_SECRET env var in production.
 *
 * UC-30: Sends reminders at 7 and 14 days, expires invites at 21 days.
 * Also expires money requests past their 30-day window.
 */
export async function POST(req: Request) {
  const authHeader = req.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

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

  const sevenDayStart    = new Date(now.getTime() - (7 * 24 + 1) * 60 * 60 * 1000)
  const sevenDayEnd      = new Date(now.getTime() - (7 * 24 - 1) * 60 * 60 * 1000)
  const fourteenDayStart = new Date(now.getTime() - (14 * 24 + 1) * 60 * 60 * 1000)
  const fourteenDayEnd   = new Date(now.getTime() - (14 * 24 - 1) * 60 * 60 * 1000)

  const reminderInvites = await prisma.transaction.findMany({
    where: {
      type:   'INVITE',
      status: 'PENDING',
      OR: [
        { initiatedAt: { gte: sevenDayStart,    lte: sevenDayEnd    } },
        { initiatedAt: { gte: fourteenDayStart, lte: fourteenDayEnd } },
      ],
    },
    include: {
      sender: { select: { displayName: true } },
    },
  })

  for (const invite of reminderInvites) {
    const ageMs    = now.getTime() - invite.initiatedAt.getTime()
    const ageDays  = Math.round(ageMs / (24 * 60 * 60 * 1000))
    const daysLeft = 21 - ageDays
    const recipient = invite.invitePhone ?? invite.inviteEmail ?? 'unknown'
    const claimUrl  = `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/claim?token=${invite.inviteToken}`

    console.log(`[CRON ${ageDays}-day reminder] ${recipient} — ${claimUrl} (${daysLeft} days left)`)
  }
}

import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'

const schema = z.object({
  direction: z.enum(['deposit', 'withdraw']),
  sourceId: z.string().min(1),
  amountDollars: z.number().positive().max(10000),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  const { direction, sourceId, amountDollars } = parsed.data

  // Verify the funding source belongs to this user
  const source = await prisma.fundingSource.findFirst({ where: { id: sourceId, userId: session.user.id } })
  if (!source) return NextResponse.json({ error: 'Funding source not found' }, { status: 404 })

  if (direction === 'deposit') {
    // Add money: increment ckBalance (simulated — real ACH would be async)
    await prisma.balance.upsert({
      where: { userId: session.user.id },
      update: { ckBalance: { increment: amountDollars } },
      create: { userId: session.user.id, ckBalance: amountDollars },
    })
    return NextResponse.json({ ok: true, direction, amountDollars })
  } else {
    // Withdraw: decrement ckBalance, check sufficient funds
    const balance = await prisma.balance.findUnique({ where: { userId: session.user.id } })
    if (!balance || Number(balance.ckBalance) < amountDollars) {
      return NextResponse.json({ error: 'Insufficient balance' }, { status: 402 })
    }
    await prisma.balance.update({
      where: { userId: session.user.id },
      data: { ckBalance: { decrement: amountDollars } },
    })
    return NextResponse.json({ ok: true, direction, amountDollars })
  }
}

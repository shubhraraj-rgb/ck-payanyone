import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const token = searchParams.get('token')

  if (!token) return NextResponse.json({ error: 'Token required' }, { status: 400 })

  const tx = await prisma.transaction.findFirst({
    where: { inviteToken: token },
    include: { sender: { select: { displayName: true, handle: true } } },
  })

  if (!tx) return NextResponse.json({ error: 'Invite not found or already claimed.' }, { status: 404 })
  if (tx.status === 'COMPLETED') return NextResponse.json({ error: 'This invite has already been claimed.' }, { status: 410 })
  if (tx.status === 'EXPIRED' || tx.status === 'CANCELLED') return NextResponse.json({ error: 'This invite has expired or been cancelled.' }, { status: 410 })

  // Return only what's needed — no sensitive data
  return NextResponse.json({
    amount: Number(tx.amount),
    senderName: tx.sender?.displayName ?? 'Someone',
    senderHandle: tx.sender?.handle ?? null,
    note: tx.note,
    expiresAt: tx.expiresAt?.toISOString() ?? null,
    inviteEmail: tx.inviteEmail,
  })
}

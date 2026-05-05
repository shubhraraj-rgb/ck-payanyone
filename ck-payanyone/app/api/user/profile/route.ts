import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true, displayName: true, handle: true, email: true,
      ckMoneyEnrolled: true, ckInvestEnrolled: true,
      kycStatus: true, kycTier: true, isRestricted: true,
      defaultReceiveDest: true,
      _count: { select: { fundingSources: true } },
    },
  })

  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json({ ...user, fundingSourceCount: user._count.fundingSources })
}

import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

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

const patchSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  reKycRequiredAt: z.string().nullable().optional(),
})

export async function PATCH(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = patchSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  const { displayName, reKycRequiredAt } = parsed.data
  const updateData: Record<string, unknown> = {}
  if (displayName !== undefined) updateData.displayName = displayName
  if (reKycRequiredAt !== undefined) {
    updateData.reKycRequiredAt = reKycRequiredAt ? new Date(reKycRequiredAt) : null
  }

  const updated = await prisma.user.update({
    where: { id: session.user.id },
    data: updateData,
    select: { id: true, displayName: true, handle: true, email: true },
  })

  return NextResponse.json(updated)
}

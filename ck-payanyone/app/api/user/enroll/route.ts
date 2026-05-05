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

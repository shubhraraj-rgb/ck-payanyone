import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const schema = z.object({
  destination: z.enum(['CK_BALANCE', 'CK_MONEY', 'CK_INVEST', 'LINKED_BANK', 'LINKED_CARD']),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: { defaultReceiveDest: parsed.data.destination as any },
    select: { defaultReceiveDest: true },
  })

  return NextResponse.json({ defaultReceiveDest: user.defaultReceiveDest })
}

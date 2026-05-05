import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { withdrawInvestFiat } from '@/lib/db/invest'

const schema = z.object({
  amount: z.number().positive(),
  destination: z.enum(['CK_BALANCE', 'LINKED_BANK']),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  try {
    const result = await withdrawInvestFiat(session.user.id, parsed.data.amount, parsed.data.destination)
    return NextResponse.json(result)
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}

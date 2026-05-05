import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { buyCrypto } from '@/lib/db/invest'
import { CRYPTO_ASSETS } from '@/lib/crypto-prices'

const schema = z.object({
  asset: z.string().refine(a => CRYPTO_ASSETS.includes(a.toUpperCase()), 'Invalid asset'),
  dollarAmount: z.number().positive().max(100000),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  try {
    const result = await buyCrypto(session.user.id, parsed.data.asset, parsed.data.dollarAmount)
    return NextResponse.json(result)
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}

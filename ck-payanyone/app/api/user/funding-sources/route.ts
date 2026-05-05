import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'
import { getFundingSources, addFundingSource, removeFundingSource } from '@/lib/db/funding-sources'
import { FundingSourceType } from '@prisma/client'

const addSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('BANK'),
    displayName: z.string().min(1),
    routingNumber: z.string().regex(/^\d{9}$/, 'Routing number must be 9 digits'),
    accountNumber: z.string().regex(/^\d{4,17}$/, 'Invalid account number'),
  }),
  z.object({
    type: z.literal('DEBIT_CARD'),
    displayName: z.string().min(1),
    cardNumber: z.string().regex(/^\d{16}$/, 'Card number must be 16 digits'),
    expiry: z.string().regex(/^\d{2}\/\d{2}$/, 'Format: MM/YY'),
    cvv: z.string().regex(/^\d{3,4}$/, 'CVV must be 3–4 digits'),
    zip: z.string().regex(/^\d{5}$/, 'ZIP must be 5 digits'),
  }),
])

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const sources = await getFundingSources(session.user.id)
  return NextResponse.json(sources)
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = addSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  const last4 = parsed.data.type === 'BANK'
    ? parsed.data.accountNumber.slice(-4)
    : parsed.data.cardNumber.slice(-4)

  const source = await addFundingSource(session.user.id, {
    type: parsed.data.type as FundingSourceType,
    displayName: parsed.data.displayName,
    last4,
  })
  return NextResponse.json(source, { status: 201 })
}

export async function DELETE(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { sourceId } = await req.json()
  try {
    await removeFundingSource(session.user.id, sourceId)
    return NextResponse.json({ ok: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}

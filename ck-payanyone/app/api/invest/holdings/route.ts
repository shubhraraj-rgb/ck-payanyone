import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getCryptoHoldings } from '@/lib/db/invest'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const holdings = await getCryptoHoldings(session.user.id)
  return NextResponse.json(holdings.map(h => ({
    ...h,
    quantity: Number(h.quantity),
    avgCostBasis: Number(h.avgCostBasis),
    currentValue: Number(h.currentValue),
  })))
}

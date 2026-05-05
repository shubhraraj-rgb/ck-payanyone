import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { handleSchema } from '@/lib/schemas'
import { checkHandleAvailability, setUserHandle } from '@/lib/db/handles'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const handle = searchParams.get('handle')
  if (!handle) return NextResponse.json({ error: 'Handle required' }, { status: 400 })

  const parsed = handleSchema.safeParse({ handle })
  if (!parsed.success) return NextResponse.json({ available: false, error: parsed.error.flatten().fieldErrors.handle?.[0] })

  const available = await checkHandleAvailability(parsed.data.handle)
  return NextResponse.json({ available })
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = handleSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  try {
    const user = await setUserHandle(session.user.id, parsed.data.handle)
    return NextResponse.json({ handle: user.handle })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 409 })
  }
}

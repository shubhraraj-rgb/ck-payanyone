import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getSystemStatus, setMaintenanceMode } from '@/lib/db/system'

export async function GET() {
  const status = await getSystemStatus()
  return NextResponse.json(status)
}

const patchSchema = z.object({
  maintenance: z.boolean(),
  message: z.string().optional(),
  restoredAt: z.string().nullable().optional(),
})

export async function PATCH(req: NextRequest) {
  const body = patchSchema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  await setMaintenanceMode(body.data.maintenance, body.data.message, body.data.restoredAt)
  return NextResponse.json({ ok: true })
}

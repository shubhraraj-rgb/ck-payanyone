import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(await prisma.device.findMany({ where: { userId: session.user.id } }))
}

export async function DELETE(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { deviceId } = await req.json()
  await prisma.device.updateMany({
    where: { id: deviceId, userId: session.user.id },
    data: { revokedAt: new Date() },
  })
  return NextResponse.json({ ok: true })
}

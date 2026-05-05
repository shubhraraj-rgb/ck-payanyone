import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q')?.trim()
  if (!q || q.length < 2) return NextResponse.json({ users: [] })

  const handle = q.startsWith('@') ? q.slice(1) : q

  const users = await prisma.user.findMany({
    where: {
      AND: [
        { id: { not: session.user.id } }, // exclude self
        {
          OR: [
            { handle: { contains: handle, mode: 'insensitive' } },
            { displayName: { contains: q, mode: 'insensitive' } },
            ...(q.includes('@') ? [{ email: { equals: q.toLowerCase() } }] : []),
          ],
        },
      ],
    },
    select: { id: true, displayName: true, handle: true, email: true },
    take: 10,
  })

  return NextResponse.json({
    users: users.map(u => ({
      type: 'HANDLE',
      value: u.handle ?? u.email,
      displayName: u.displayName,
      handle: u.handle,
    })),
  })
}

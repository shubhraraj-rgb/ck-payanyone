import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { AppHeader } from '@/components/app-header'
import { QRDisplay } from '@/components/qr/qr-display'

export default async function QRPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const user = await prisma.user.findUnique({
    where:  { id: session.user.id },
    select: { handle: true, displayName: true },
  })

  if (!user?.handle) {
    redirect('/home?setupHandle=1')
  }

  return (
    <div style={{ maxWidth: '430px', margin: '0 auto', minHeight: '100vh', background: '#F5F8FB' }}>
      <AppHeader title="My QR Code" showBack />
      <QRDisplay handle={user.handle} userName={user.displayName} />
    </div>
  )
}

import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { AppHeader } from '@/components/app-header'
import { ReceivePrefsClient } from './receive-prefs-client'

export default async function ReceivePrefsPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { defaultReceiveDest: true, ckMoneyEnrolled: true, ckInvestEnrolled: true },
  })
  if (!user) redirect('/login')

  return (
    <div>
      <AppHeader title="Receive Preferences" showBack />
      <ReceivePrefsClient
        current={user.defaultReceiveDest ?? 'CK_BALANCE'}
        ckMoneyEnrolled={user.ckMoneyEnrolled}
        ckInvestEnrolled={user.ckInvestEnrolled}
      />
    </div>
  )
}

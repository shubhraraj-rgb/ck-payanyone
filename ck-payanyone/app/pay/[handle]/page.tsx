import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import { PayLinkPage } from '@/components/pay-link-page'

type Props = {
  params: Promise<{ handle: string }>
}

export async function generateMetadata({ params }: Props) {
  const { handle: rawHandle } = await params
  const handle = rawHandle.replace(/^@/, '')
  const user = await prisma.user.findUnique({
    where:  { handle },
    select: { displayName: true, handle: true },
  })
  if (!user) return { title: 'User not found | Credit Karma Pay' }
  return {
    title: `Pay ${user.displayName ?? '@' + user.handle} | Credit Karma Pay`,
    description: `Send money to ${user.displayName ?? '@' + user.handle} on Credit Karma — fee-free.`,
  }
}

export default async function PayHandlePage({ params }: Props) {
  const { handle: rawHandle } = await params
  const handle = rawHandle.replace(/^@/, '')

  const user = await prisma.user.findUnique({
    where:  { handle },
    select: { displayName: true, handle: true },
  })

  if (!user) notFound()

  return (
    <PayLinkPage
      recipientHandle={user.handle!}
      recipientName={user.displayName}
      recipientImage={null}
    />
  )
}

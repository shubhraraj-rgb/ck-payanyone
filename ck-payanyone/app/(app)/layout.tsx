import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/bottom-nav'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect('/login')

  return (
    <div style={{ position: 'relative', minHeight: '100vh' }}>
      <main style={{ paddingBottom: '64px' }}>
        {children}
      </main>
      <BottomNav />
    </div>
  )
}

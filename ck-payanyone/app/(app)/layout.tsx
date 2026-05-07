import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/bottom-nav'
import { MaintenancePoller } from '@/components/maintenance-poller'
import { MobileShell } from '@/components/mobile-shell'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect('/login')

  return (
    <MobileShell>
      {/* Full height flex column so BottomNav sticks to bottom */}
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
        <MaintenancePoller />
        <main style={{ flex: 1 }}>
          {children}
        </main>
        <BottomNav />
      </div>
    </MobileShell>
  )
}
